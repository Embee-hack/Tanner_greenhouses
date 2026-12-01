import { isIncidentActive } from './incidents';

// The same recorded-issue meaning is used in the directory and Overview.
export function greenhouseIssueState(house, incidents = []) {
  const issues = incidents.filter(incident =>
    (incident.greenhouse_id === house.id || incident.greenhouse_ids?.includes(house.id)) && isIncidentActive(incident.status));
  const urgent = issues.some(issue => ['high', 'critical'].includes(String(issue.severity || '').trim().toLowerCase()));
  return {
    count: issues.length,
    tone: issues.length ? (urgent ? 'danger' : 'warning') : 'success',
    description: issues.length ? (urgent ? 'High / critical unresolved issue' : 'Other unresolved issue') : 'No recorded unresolved issues',
  };
}
