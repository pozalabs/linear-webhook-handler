import {
  LinearWebhookAttachmentData,
  LinearWebhookAttachmentGithubMetadata,
  LinearWebhookData,
  LinearWebhookIssueData,
  LinearWebhookPayload,
} from './linear-schema';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';

interface GithubMetadata {
  id: string;
  url: string;
  title: string;
  branch: string;
  number: number;
  repoName: string;
  repoLogin: string;
  userLogin: string;
}

interface LinearIssue {
  identifier: string;
  title: string;
  branchName: string;
  labels: {
    nodes: {
      name: string;
    }[];
  };
  attachments: {
    nodes: {
      sourceType: string;
      metadata: { [key: string]: any };
    }[];
  };
}

interface LinearIssueResponse {
  issue: LinearIssue;
}

export const retrieveLinearIssue = async (
  linearClient: LinearClient,
  issueId: string,
): Promise<LinearIssue> => {
  const graphqlClient = linearClient.client;
  const response = await graphqlClient.rawRequest(
    `
    query issue($issueId: String!) {
      issue(id: $issueId) {
        identifier
        title
        branchName
        labels {
          nodes {
            name
          }
        }
        attachments {
          nodes {
            sourceType
            metadata
          }
        }
      }
    }`,
    { issueId },
  );
  return (response.data as LinearIssueResponse).issue;
};

const SYNCED_LABELS = [
  'Feature',
  'Improvement',
  'Bug',
  'Documentation',
  'Maintenance',
  'Remove',
  'Deploy',
];

const linearLabelToGithubLabel = (linearLabels: { name: string }[]): string[] => {
  return linearLabels
    .filter((label) => SYNCED_LABELS.some((s) => s.toLowerCase() === label.name.toLowerCase()))
    .map((label) => label.name);
};

export const linearIssueWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  webhookData: LinearWebhookIssueData,
): Promise<void> => {
  const issue = await retrieveLinearIssue(linearClient, webhookData.id);
  const matchedNode = issue.attachments.nodes.find(
    (item) =>
      item.sourceType == 'github' &&
      (item.metadata as GithubMetadata).branch === issue.branchName.toLowerCase(),
  );

  if (!matchedNode) {
    return;
  }

  const githubMetadata = matchedNode.metadata as GithubMetadata;
  const { data: currentPullRequest } = await octokit.pulls.get({
    owner: githubMetadata.repoLogin,
    repo: githubMetadata.repoName,
    pull_number: githubMetadata.number,
  });

  const currentAssignees = currentPullRequest.assignees?.map((item) => item.login) ?? [];
  await octokit.issues.update({
    owner: githubMetadata.repoLogin,
    repo: githubMetadata.repoName,
    issue_number: githubMetadata.number,
    title: `${issue.identifier}: ${issue.title}`,
    assignees: [...new Set([githubMetadata.userLogin, ...currentAssignees])],
    labels: linearLabelToGithubLabel(issue.labels.nodes),
  });
};

export const linearIssueAttachmentWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  webhookData: LinearWebhookAttachmentData,
) => {
  const { sourceType } = webhookData;

  if (sourceType !== 'github') {
    return;
  }

  const githubMetadata = webhookData.metadata as LinearWebhookAttachmentGithubMetadata;
  const issue = await retrieveLinearIssue(linearClient, webhookData.issueId);
  await octokit.issues.update({
    owner: githubMetadata.repoLogin,
    repo: githubMetadata.repoName,
    issue_number: githubMetadata.number,
    title: `${issue.identifier}: ${issue.title}`,
    assignees: [githubMetadata.userLogin],
    labels: linearLabelToGithubLabel(issue.labels.nodes),
  });
};

export const linearWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  payload: LinearWebhookPayload<LinearWebhookData[keyof LinearWebhookData]>,
): Promise<void> => {
  switch (payload.type) {
    case 'Issue': {
      if (!['create', 'update'].includes(payload.action)) {
        return;
      }
      return await linearIssueWebhookHandler(
        linearClient,
        octokit,
        payload.data as LinearWebhookData['Issue'],
      );
    }
    case 'Attachment': {
      if (payload.action !== 'create') {
        return;
      }
      return await linearIssueAttachmentWebhookHandler(
        linearClient,
        octokit,
        payload.data as LinearWebhookData['Attachment'],
      );
    }
    default: {
      return;
    }
  }
};
