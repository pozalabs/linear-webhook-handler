import { Handler } from '@netlify/functions';
import { LinearClient } from '@linear/sdk';
import { Client as NotionClient } from '@notionhq/client';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { LinearWebhookData, LinearWebhookPayload } from './linear-schema';
import { linearIssueWebhookHandler } from './issue-webhook-handler';
import { settings } from './settings';
import { githubWebhookHandler } from './notion-handler';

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
        settings,
      );
      return;
    }
    default: {
      return;
    }
  }
};

const createOctokit = async (): Promise<Octokit> => {
  // https://docs.github.com/en/developers/apps/building-github-apps/authenticating-with-github-apps#authenticating-as-a-github-app
  // 사용자 관련 API를 호출하려면 `installation`으로 인증

  const auth = createAppAuth({
    appId: parseInt(process.env.GITHUB_APP_ID as string),
    // https://github.com/auth0/node-jsonwebtoken/issues/642#issuecomment-585173594
    privateKey: (process.env.GITHUB_APP_PRIVATE_KEY as string).replace(/\\n/gm, '\n'),
    clientId: process.env.GITHUB_APP_CLIENT_ID,
    clientSecret: process.env.GITHUB_APP_CLIENT_SECRET,
  });
  const { token: appAuthToken } = await auth({ type: 'app' });
  const appAuthedOctokit = new Octokit({ auth: `Bearer ${appAuthToken}` });
  const {
    data: { id: installationId },
  } = await appAuthedOctokit.apps.getOrgInstallation({
    org: 'pozalabs',
  });

  const { token: userAuthToken } = await auth({
    type: 'installation',
    installationId: installationId,
  });
  return new Octokit({ auth: userAuthToken });
};

export const handler: Handler = async (event, context) => {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const body = JSON.parse(event.body!);
  console.log(body);

  switch (true) {
    case body.hasOwnProperty('type') && body.hasOwnProperty('webhookId'):
      try {
        await webhookHandler(
          new LinearClient({ apiKey: process.env.LINEAR_API_KEY }),
          await createOctokit(),
          body as LinearWebhookPayload<LinearWebhookData[keyof LinearWebhookData]>,
        );
      } catch (e) {
        console.log(e);
      }
      break;
    case body.hasOwnProperty('action'):
      await githubWebhookHandler(
        new NotionClient({ auth: process.env.NOTION_SECRET_TOKEN }),
        await createOctokit(),
        body,
      );
      break;
    default:
      break;
  }
  return { statusCode: 200 };
};
