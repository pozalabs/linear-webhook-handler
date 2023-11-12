import { Client } from '@notionhq/client';
import { Octokit } from '@octokit/rest';
import { Endpoints } from '@octokit/types';
import { PageObjectResponse, RichTextItemResponse } from '@notionhq/client/build/src/api-endpoints';

const NOTION_WORKSPACE_USER_ID = 126720449;

const githubWebhookHandler = async (
  notionClient: Client,
  octokit: Octokit,
  event: { [key: string]: any },
) => {
  const { action, comment } = event;
  switch (true) {
    case !(action && comment && action === 'create'):
      return await githubIssueCommentWebhookHandler(notionClient, octokit, event);
    default:
      return;
  }
};

const githubIssueCommentWebhookHandler = async (
  notionClient: Client,
  octokit: Octokit,
  event: { [key: string]: any },
) => {
  const { action, comment } = event;
  if (!(action && comment && action === 'create')) {
    return;
  }

  const { user, body } =
    comment as Endpoints['GET /repos/{owner}/{repo}/issues/comments/{comment_id}']['response']['data'];
  if (user?.id !== NOTION_WORKSPACE_USER_ID) {
    return;
  }

  const notionPageUrl = (body ?? '').match(/https.*/)?.at(0) ?? '';
  if (!notionPageUrl) {
    return;
  }

  const notionPageId = notionPageUrl.split('/').at(-1) ?? '';
  const response = await notionClient.pages.retrieve({
    page_id: notionPageId,
  });
  const taskMetadata = getTaskMetadataFromPage(response as PageObjectResponse);

  const [, owner, repoName, , pullNumber] = event['issue_url'].split('/');
  const { data: currentPullRequest } = await octokit.pulls.get({
    owner: owner,
    repo: repoName,
    pull_number: parseInt(pullNumber),
  });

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

  const taskNameObject = properties['Task name'] as {
    type: 'title';
    title: Array<RichTextItemResponse>;
    id: string;
  };
  const taskName = taskNameObject.title.at(0)?.plain_text ?? '';

  const taskIdObject = properties['Task ID'] as {
    type: 'unique_id';
    unique_id: {
      prefix: string | null;
      number: number | null;
    };
    id: string;
  };
  const { prefix, number } = taskIdObject.unique_id;
  const taskId = `${prefix ?? ''}-${number ?? ''}`;

  return {
    taskId: taskId,
    taskName: taskName,
  };
};
