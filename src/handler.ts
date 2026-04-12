import { APIGatewayProxyHandler } from 'aws-lambda';
import { LinearClient } from '@linear/sdk';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { githubWebhookHandler } from './github-webhook-handler';
import { linearWebhookHandler } from './issue-webhook-handler';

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
    installationId,
  });
  return new Octokit({ auth: userAuthToken });
};

export const handler: APIGatewayProxyHandler = async (event, context) => {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const body = JSON.parse(event.body!);
  console.log(body);

  try {
    const linearClient = new LinearClient({ apiKey: process.env.LINEAR_API_KEY });
    const octokit = await createOctokit();
    const githubEvent = event.headers['X-GitHub-Event'] || event.headers['x-github-event'];

    if (githubEvent) {
      await githubWebhookHandler(linearClient, octokit, githubEvent, body);
    } else {
      await linearWebhookHandler(linearClient, octokit, body);
    }
  } catch (e) {
    console.error(e);
  }

  return { statusCode: 200, body: '' };
};
