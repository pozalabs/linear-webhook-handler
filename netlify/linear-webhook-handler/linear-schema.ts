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

export interface LinearWebhookData {
  ['Issue']: LinearWebhookIssueData;
}

export interface LinearWebhookPayload<Data> {
  action: string;
  type: 'Issue';
  data: Data;
  updateFrom?: { [key: string]: string };
}
