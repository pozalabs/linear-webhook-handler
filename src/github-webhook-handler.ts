import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';
import { linearLabelToGithubLabel } from './issue-webhook-handler';

interface GithubPullRequestEvent {
  action: string;
  pull_request: {
    number: number;
    head: {
      ref: string;
    };
    user: {
      login: string;
    };
    assignees: {
      login: string;
    }[];
    labels: {
      name: string;
    }[];
  };
  repository: {
    name: string;
    owner: {
      login: string;
    };
  };
}

interface LinearIssueByBranch {
  identifier: string;
  title: string;
  labels: {
    nodes: {
      name: string;
    }[];
  };
}

interface LinearIssueByBranchResponse {
  issueVcsBranchSearch: LinearIssueByBranch | null;
}

const searchLinearIssueByBranch = async (
  linearClient: LinearClient,
  branchName: string,
): Promise<LinearIssueByBranch | null> => {
  const response = await linearClient.client.rawRequest(
    `
    query issueVcsBranchSearch($branchName: String!) {
      issueVcsBranchSearch(branchName: $branchName) {
        identifier
        title
        labels {
          nodes {
            name
          }
        }
      }
    }`,
    { branchName },
  );
  return (response.data as LinearIssueByBranchResponse).issueVcsBranchSearch;
};

const githubPullRequestHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  event: GithubPullRequestEvent,
): Promise<void> => {
  if (!['opened', 'synchronize'].includes(event.action)) {
    return;
  }

  const branchName = event.pull_request.head.ref;
  const issue = await searchLinearIssueByBranch(linearClient, branchName);

  if (!issue) {
    return;
  }

  const currentAssignees = event.pull_request.assignees?.map((item) => item.login) ?? [];
  const currentLabels = event.pull_request.labels?.map((item) => item.name) ?? [];
  const syncedLabels = linearLabelToGithubLabel(issue.labels.nodes);
  const labelsAlreadySynced = syncedLabels.every((label) => currentLabels.includes(label));

  await octokit.issues.update({
    owner: event.repository.owner.login,
    repo: event.repository.name,
    issue_number: event.pull_request.number,
    title: `${issue.identifier}: ${issue.title}`,
    assignees: [...new Set([event.pull_request.user.login, ...currentAssignees])],
    ...(labelsAlreadySynced ? {} : { labels: syncedLabels }),
  });
};

export const githubWebhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  eventType: string,
  payload: unknown,
): Promise<void> => {
  switch (eventType) {
    case 'pull_request': {
      return await githubPullRequestHandler(linearClient, octokit, payload as GithubPullRequestEvent);
    }
    default: {
      return;
    }
  }
};
