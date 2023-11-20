# linear-webhook-handler

Linear 변경 사항을 Github PR에 반영합니다.

- 제목을 자동 설정합니다. (형식: `{issue id}: {issue title}`)
- Assignee, Labels를 자동 설정합니다.

## 개발 서버 실행

프로젝트 루트에서 아래 명령어를 실행합니다.
```shell
$ netlify function:serve
```

URL: http://localhost:9000/.netlify/functions/linear-webhook-handler

## 빌드

프로젝트 루트에서 아래 명령어를 실행합니다.
```shell
$ netlify functions:build --src netlify --functions dist
```

## 배포

현재는 Lambda 자동 배포가 설정되어 있지 않아 수동으로 배포합니다.
1. 배포 결과물 코드를 복사합니다.
2. AWS Lambda > linear-webhook-handler로 이동한 뒤 복사한 코드를 붙여넣고 배포합니다.
