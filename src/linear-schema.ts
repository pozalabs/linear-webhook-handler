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

export type LinearWebhookPayload =
  | {
      type: 'Issue';
      action: string;
      data: LinearWebhookIssueData;
      updateFrom?: Record<string, string>;
    }
  | {
      type: 'Attachment';
      action: string;
      data: LinearWebhookAttachmentData;
      updateFrom?: Record<string, string>;
    };
