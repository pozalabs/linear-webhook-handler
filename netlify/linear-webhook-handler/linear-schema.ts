export interface Assignee {
  id: string;
  name: string;
}

export interface Cycle {
  id: string;
  number: number;
  startsAt: Date;
  endsAt: Date;
}

export interface State {
  id: string;
  name: string;
  color: string;
  type?: string;
}

export interface Team {
  id: string;
  name: string;
  key: string;
}

export interface LinearWebhookIssueData {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  number: number;
  title: string;
  description: string;
  priority: number;
  boardOrder: number;
  sortOrder: number;
  startedAt: Date;
  teamId: string;
  cycleId: string;
  previousIdentifiers: any[];
  creatorId: string;
  assigneeId: string;
  stateId: string;
  priorityLabel: string;
  subscriberIds: string[];
  labelIds: string[];
  assignee: Assignee;
  cycle: Cycle;
  state: State;
  team: Team;
  labels: State[];
}

export interface LinearWebhookAttachmentGithubMetadata {
  status: string;
  number: string;
  url: string;
  id: string;
  title: string;
  branch: string;
  userLogin: string;
  repoName: string;
  source: { type: string; pullRequestId: string };
  sourceType: string;
  issueId: string;
}

export interface LinearWebhookAttachmentData {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  title: string;
  url: string;
  metadata: { [key: string]: any };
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
