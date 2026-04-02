export interface LinearWebhookIssueData {
  id: string;
}

export interface LinearWebhookAttachmentGithubMetadata {
  status: string;
  number: number;
  url: string;
  id: string;
  title: string;
  branch: string;
  userLogin: string;
  repoLogin: string;
  repoName: string;
  issueId: string;
}

export interface LinearWebhookAttachmentData {
  sourceType: string;
  metadata: { [key: string]: any };
  issueId: string;
}

export interface LinearWebhookData {
  ['Issue']: LinearWebhookIssueData;
  ['Attachment']: LinearWebhookAttachmentData;
}

export interface LinearWebhookPayload<Data> {
  action: string;
  type: 'Issue' | 'Attachment';
  data: Data;
  updateFrom?: { [key: string]: string };
}
