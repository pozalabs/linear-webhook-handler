# linear-webhook-handler

Linear 변경 사항을 Github PR에 반영합니다.

- 제목을 자동 설정합니다. (형식: `{issue id}: {issue title}`)
- Assignee, Labels를 자동 설정합니다.

## 빌드

```shell
npm ci
npm run build
npm run package  # dist/function.zip 생성
```

## 배포

`main` 브랜치에 push하면 GitHub Actions가 자동 배포합니다.

### 필요한 GitHub Secrets

- `AWS_ROLE_ARN`: Lambda 배포용 IAM Role ARN (OIDC 인증)

### 필요한 Lambda 환경 변수

- `LINEAR_API_KEY`
- `GITHUB_APP_ID`
- `GITHUB_APP_PRIVATE_KEY`
- `GITHUB_APP_CLIENT_ID`
- `GITHUB_APP_CLIENT_SECRET`
