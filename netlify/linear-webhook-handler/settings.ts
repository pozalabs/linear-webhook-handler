export class Settings {
  priorityLabelEnabledRepositories: string[];

  constructor(priorityLabelEnabledRepositories: string[]) {
    this.priorityLabelEnabledRepositories = priorityLabelEnabledRepositories;
  }

  public isPriorityLabelEnabled(repoName: string): boolean {
    return this.priorityLabelEnabledRepositories.includes(repoName);
  }

  public static default(): Settings {
    return new Settings(['viodio-service-fe', 'pozalabs-homepage', 'dio-fe', 'laive-fe']);
  }
}

export const settings = Settings.default();
