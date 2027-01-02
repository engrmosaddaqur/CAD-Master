import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('firestore.rules enforces default-deny, auth verification, bounds, and collab subcollection access', () => {
  const root = process.cwd();
  const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');

  // 1. Default deny catch-all at root
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

  // 2. Email verification & identity helpers
  assert.ok(rules.includes('function isSignedIn()'));
  assert.ok(rules.includes('function isEmailVerified()'));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));

  // 3. Project access gates (owner, sharedEmails, admin)
  assert.ok(rules.includes('function hasProjectReadAccess(projectData)'));
  assert.ok(rules.includes('function hasProjectWriteAccess(projectData)'));
  assert.ok(rules.includes('request.auth.token.email.lower() in projectData.sharedEmails'));

  // 4. Volumetric array & string bounds
  assert.ok(rules.includes('data.sharedEmails is list'));
  assert.ok(rules.includes('data.sharedEmails.size() <= 10'));
  assert.ok(rules.includes('data.revision is int && data.revision >= 1'));
  assert.ok(rules.includes('data.name.size() <= 120'));

  // 5. Real-time collaboration subcollections protected
  assert.ok(rules.includes('match /presence/{userId}'));
  assert.ok(rules.includes('match /locks/{lockId}'));
  assert.ok(rules.includes('match /comments/{commentId}'));

  // 6. Blueprint file stays synchronized with core collections
  const blueprint = JSON.parse(
    fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8')
  ) as { entities?: Record<string, unknown>; firestore?: Record<string, unknown> };
  assert.ok(blueprint.entities && Object.keys(blueprint.entities).length > 0);
  assert.ok(blueprint.firestore && Object.keys(blueprint.firestore).length > 0);
});
