import { Handler } from '@netlify/functions';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';
import { LinearWebhookData, LinearWebhookPayload } from './linear-schema';
import { linearIssueWebhookHandler } from './issue-webhook-handler';

const webhookHandler = async (
  linearClient: LinearClient,
  octokit: Octokit,
  payload: LinearWebhookPayload<LinearWebhookData[keyof LinearWebhookData]>,
): Promise<void> => {
  switch (payload.type) {
    case 'Issue': {
      if (!['create', 'update'].includes(payload.action)) {
        return;
      }
      await linearIssueWebhookHandler(
        linearClient,
        octokit,
        payload.data as LinearWebhookData['Issue'],
      );
      return;
    }
    default: {
      return;
    }
  }
};

export const handler: Handler = async (event, context) => {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const body = JSON.parse(event.body!);
  try {
    await webhookHandler(
      new LinearClient({ apiKey: process.env.LINEAR_API_KEY }),
      new Octokit({ auth: process.env.GITHUB_TOKEN }),
      body as LinearWebhookPayload<LinearWebhookData[keyof LinearWebhookData]>,
    );
  } catch (e) {
    console.log(e);
  }
  return { statusCode: 200 };
};
