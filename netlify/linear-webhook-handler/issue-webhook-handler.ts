import {
  LinearWebhookAttachmentData,
  LinearWebhookAttachmentGithubMetadata,
  LinearWebhookData,
  LinearWebhookIssueData,
  LinearWebhookPayload,
} from './linear-schema';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';
import { settings, Settings } from './settings';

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
  id: string;
  identifier: string;
  title: string;
  branchName: string;
  priority: number;
  labels: {
    nodes: {
      name: string;
    }[];
  };
  attachments: {
    nodes: {
      id: string;
      title: string;
      metadata: { [key: string]: any };
      source: { [key: string]: any };
      sourceType: string;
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
        id
        identifier
        title
        branchName
        priority
        labels {
          nodes {
            name
          }
        }
        attachments {
          nodes {
            id
            createdAt
            updatedAt
            archivedAt
            title
            subtitle
            url
            metadata
            source
            sourceType
            groupBySource
          }
        }
      }  
    }`,
    { issueId: issueId },
  );
  return (response.data as LinearIssueResponse).issue;
};

const LABEL_MAPPING = [
  { linearLabel: 'Feature', githubLabel: 'enhancement' },
  { linearLabel: 'Improvement', githubLabel: 'enhancement' },
  { linearLabel: 'Bug', githubLabel: 'bug' },
  { linearLabel: 'Documentation', githubLabel: 'documentation' },
  { linearLabel: 'Maintenance', githubLabel: 'maintenance' },
  { linearLabel: 'Remove', githubLabel: 'remove' },
  { linearLabel: 'Migration', githubLabel: 'migration' },
  { linearLabel: 'Deploy', githubLabel: 'deploy' },
  { linearLabel: 'Selp', githubLabel: 'selp' },
];

const DEFAULT_PRIORITY_GITHUB_LABEL = 'D-3';
const PRIORITY_MAPPING = [
  { linearPriority: 1, githubLabel: 'D-0' },
  { linearPriority: 2, githubLabel: 'D-1' },
  { linearPriority: 3, githubLabel: 'D-2' },
  { linearPriority: 4, githubLabel: DEFAULT_PRIORITY_GITHUB_LABEL },
  { linearPriority: 0, githubLabel: DEFAULT_PRIORITY_GITHUB_LABEL },
];

const linearLabelToGithubLabel = (linearLabels: { name: string }[]): string[] => {
  const result = linearLabels
    .map(
      (label) =>
        LABEL_MAPPING.find((item) => item.linearLabel.toLowerCase() === label.name.toLowerCase())
          ?.githubLabel,
    )
    .filter((githubLabel) => githubLabel !== undefined);
  return result as string[];
};

const linearPriorityToGithubLabel = (linearPriority: number): string[] => {
  const result = PRIORITY_MAPPING.find((item) => item.linearPriority === linearPriority);
  return [result?.githubLabel ?? DEFAULT_PRIORITY_GITHUB_LABEL];
};

export const linearIssueWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  webhookData: LinearWebhookIssueData,
  settings: Settings,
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
    labels: [
      ...linearLabelToGithubLabel(issue.labels.nodes),
      ...(settings.isPriorityLabelEnabled(githubMetadata.repoName)
        ? linearPriorityToGithubLabel(issue.priority)
        : []),
    ],
  });
};

export const linearIssueAttachmentWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  webhookData: LinearWebhookAttachmentData,
) => {
  const { sourceType } = webhookData;

  if (!sourceType || sourceType !== 'github') {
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
    labels: [
      ...linearLabelToGithubLabel(issue.labels.nodes),
      ...(settings.isPriorityLabelEnabled(githubMetadata.repoName)
        ? linearPriorityToGithubLabel(issue.priority)
        : []),
    ],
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
        settings,
      );
    }
    case 'Attachment': {
      if (!['create'].includes(payload.action)) {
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
