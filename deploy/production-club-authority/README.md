# Production Club authority compatibility release

Preserves the previously reviewed production Field rules. Adds server-only authority and merchant records, gates new Community Club creation on a matching independent approval, and permits applicant-owned portrait uploads. Existing Club child-data access is preserved. Company Club creation remains server-owned. Deploy only this config to production. The preparation script verifies the live rules baseline and stores rollback files under Downloads/fanm-backups before any deployment.
