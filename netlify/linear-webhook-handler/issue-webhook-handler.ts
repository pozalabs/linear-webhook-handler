import { LinearWebhookIssueData } from './linear-schema';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';

interface LinearIssue {
  id: string;
  identifier: string;
  title: string;
  branchName: string;
  integrationResources: {
    nodes: {
      pullRequest: {
        id: string;
        title: string;
        branch: string;
        number: number;
        repoName: string;
        repoLogin: string;
      };
    }[];
  };
}

interface LinearIssueResponse {
  issue: LinearIssue;
}

const retrieveLinearIssue = async (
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
        integrationResources {
          nodes {
            pullRequest {
              id
              title
              branch
              number
              repoName
              repoLogin
            }
          }
        }
      }  
    }`,
    { issueId: issueId },
  );
  return (response.data as LinearIssueResponse).issue;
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
  await octokit.pulls.update({
    owner: matchedPullRequest.repoLogin,
    repo: matchedPullRequest.repoName,
    pull_number: matchedPullRequest.number,
    title: `${issue.identifier}: ${issue.title}`,
  });
};
