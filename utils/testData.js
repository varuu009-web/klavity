import { randomUUID } from 'node:crypto';
export function uniqueName(prefix = 'QA Automation') {
  return `${prefix} ${randomUUID()}`;
}
