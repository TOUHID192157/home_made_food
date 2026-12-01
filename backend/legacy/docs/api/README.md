# API boundary

There is no custom HTTP API in the current frontend build. Catalog reads and authentication use Supabase directly; role workflow mutations are browser-local demonstrations. The second database migration intentionally withholds order and complaint writes pending trusted transactional handlers.
