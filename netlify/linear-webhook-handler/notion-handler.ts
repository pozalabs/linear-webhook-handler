import { Client } from '@notionhq/client';
import { Octokit } from '@octokit/rest';
import { Endpoints } from '@octokit/types';
import { PageObjectResponse, RichTextItemResponse } from '@notionhq/client/build/src/api-endpoints';
import { URL } from 'url';

const NOTION_BOT_USER_ID = 126720449;
const LINEAR_BOT_USER_ID = 44709815;
const KNOWN_NOTION_TASK_ID_PREFIXES = ['GEN', 'PZ'];

export const githubWebhookHandler = async (
  notionClient: Client,
  octokit: Octokit,
  event: { [key: string]: any },
) => {
  const { action, comment, pull_request: pullRequest } = event;
  switch (true) {
    case action && comment && ['created', 'edited'].includes(action):
      await githubIssueCommentWebhookHandler(notionClient, octokit, event);
      return;
    case action && pullRequest !== undefined && ['opened'].includes(action):
      await githubPullRequestWebhookHandler(octokit, event);
      return;
    default:
      return;
  }
};

const githubPullRequestWebhookHandler = async (octokit: Octokit, event: { [key: string]: any }) => {
  const { pull_request: pullRequest } = event;
  const { head, title } =
    pullRequest as Endpoints['GET /repos/{owner}/{repo}/pulls/{pull_number}']['response']['data'];
  const updatedTitle = head.ref.toUpperCase();

  if (!KNOWN_NOTION_TASK_ID_PREFIXES.includes(updatedTitle.split('-')[0].toUpperCase())) {
    return;
  }

  if (title.startsWith(`${updatedTitle}:`)) {
    return;
  }

  const {
    repository: {
      name: repoName,
      owner: { login: owner },
    },
  } = event;

  const { data: comments } = await octokit.issues.listComments({
    owner: owner,
    repo: repoName,
    issue_number: pullRequest.number,
  });

  if (comments.find((comment) => comment?.user?.id === LINEAR_BOT_USER_ID)) {
    return;
  }

  await octokit.issues.update({
    owner: owner,
    repo: repoName,
    issue_number: pullRequest.number,
    title: updatedTitle,
  });
};

const githubIssueCommentWebhookHandler = async (
  notionClient: Client,
  octokit: Octokit,
  event: { [key: string]: any },
) => {
  const { comment } = event;
  const { user, body } =
    comment as Endpoints['GET /repos/{owner}/{repo}/issues/comments/{comment_id}']['response']['data'];

  if (user?.id !== NOTION_BOT_USER_ID) {
    return;
  }

  const notionPageUrl = new URL((body ?? '').match(/https.*/)?.at(0) ?? '');
  const notionPageId = notionPageUrl.pathname.substring(1).split('-').at(-1) ?? '';
  const response = await notionClient.pages.retrieve({
    page_id: notionPageId,
  });
  const taskMetadata = getTaskMetadataFromPage(response as PageObjectResponse);

  const {
    repository: {
      name: repoName,
      owner: { login: owner },
    },
    issue: { number: pullNumber },
  } = event;

  await octokit.issues.update({
    owner: owner,
    repo: repoName,
    issue_number: pullNumber,
    title: `${taskMetadata.taskId}: ${taskMetadata.taskName}`,
  });
};

const getTaskMetadataFromPage = (
  response: PageObjectResponse,
): { taskId: string; taskName: string } => {
  const { properties } = response;
  const propertyKeys = Object.keys(properties);

  const taskNameKey = propertyKeys.find((key) => properties[key].type === 'title') as string;
  const taskNameObject = properties[taskNameKey ?? 'Task name'] as {
    type: 'title';
    title: Array<RichTextItemResponse>;
    id: string;
  };

  const taskIdKey = propertyKeys.find((key) => properties[key].type === 'unique_id') as string;
  const taskIdObject = properties[taskIdKey] as {
    type: 'unique_id';
    unique_id: {
      prefix: string | null;
      number: number | null;
    };
    id: string;
  };

  const { prefix, number } = taskIdObject?.unique_id ?? {};
  return {
    taskId: `${prefix ?? ''}-${number ?? ''}`,
    taskName: taskNameObject?.title.at(0)?.plain_text ?? '',
  };
};
