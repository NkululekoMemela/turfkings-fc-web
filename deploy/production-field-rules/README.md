# Production Field rules compatibility release

Adds the Field subtree rules already deployed in staging and their helper functions to the captured production rules. Existing non-Field Firestore and Storage rules are preserved. This does not migrate private Club data, publish missing data projections, change memberships or deploy Functions.

Deploy only this configuration, explicitly to five-asides-near-me:

    firebase deploy --project five-asides-near-me --config deploy/production-field-rules/firebase.json --only firestore:rules,storage

Emulator verification, from this directory with the repository dependencies installed:

    firebase emulators:exec --project demo-field-rules-release --only firestore,storage 'node --test --test-concurrency=1 tests/*.test.mjs'

The preparer stores the previous released rules and release metadata under Downloads/fanm-backups before deployment. Rollback is possible with the firebase.json in that backup directory, targeting the same production project. No app data is included in those backups.
