import { Handler } from '@netlify/functions';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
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

const createOctokit = (): Octokit => {
  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: parseInt(process.env.GITHUB_APP_ID as string),
      privateKey: process.env.GITHUB_APP_PRIVATE_KEY as string,
      clientId: process.env.GITHUB_APP_CLIENT_ID,
      clientSecret: process.env.GITHUB_APP_CLIENT_SECRET,
    },
  });
};

export const handler: Handler = async (event, context) => {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const body = JSON.parse(event.body!);
  try {
    await webhookHandler(
      new LinearClient({ apiKey: process.env.LINEAR_API_KEY }),
      createOctokit(),
      body as LinearWebhookPayload<LinearWebhookData[keyof LinearWebhookData]>,
    );
  } catch (e) {
    console.log(e);
  }
  return { statusCode: 200 };
};
