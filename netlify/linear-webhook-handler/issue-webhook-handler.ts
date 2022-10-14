import { LinearWebhookIssueData } from './linear-schema';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';

interface LinearIssue {
  id: string;
  identifier: string;
  title: string;
  branchName: string;
  labels: {
    nodes: {
      name: string;
    }[];
  };
  integrationResources: {
    nodes: {
      pullRequest: {
        id: string;
        title: string;
        branch: string;
        number: number;
        repoName: string;
        repoLogin: string;
        userLogin: string;
      };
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
        labels {
          nodes {
            name
          }
        }
        integrationResources {
          nodes {
            pullRequest {
              id
              title
              branch
              number
              repoName
              repoLogin
              userLogin
            }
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
];

const linearLabelToGithubLabel = (linearLabels: { name: string }[]): string[] => {
  const result = linearLabels
    .map((label) => LABEL_MAPPING.find((item) => item.linearLabel === label.name)?.githubLabel)
    .filter((githubLabel) => githubLabel !== undefined);
  return result as string[];
};

export const linearIssueWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  webhookData: LinearWebhookIssueData,
): Promise<void> => {
  const issue = await retrieveLinearIssue(linearClient, webhookData.id);
  const matchedNode = issue.integrationResources.nodes.find(
    (item) => item.pullRequest.branch === issue.branchName,
  );

  if (!matchedNode) {
    return;
  }

  const matchedPullRequest = matchedNode.pullRequest;
  const { data: currentPullRequest } = await octokit.pulls.get({
    owner: matchedPullRequest.repoLogin,
    repo: matchedPullRequest.repoName,
    pull_number: matchedPullRequest.number,
  });

  const currentAssignees = currentPullRequest.assignees?.map((item) => item.login) ?? [];
  await octokit.issues.update({
    owner: matchedPullRequest.repoLogin,
    repo: matchedPullRequest.repoName,
    issue_number: matchedPullRequest.number,
    title: `${issue.identifier}: ${issue.title}`,
    assignees: [...new Set([matchedPullRequest.userLogin, ...currentAssignees])],
    labels: linearLabelToGithubLabel(issue.labels.nodes),
  });
};
