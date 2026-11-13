// Container health: the process is up. /api/health is the one that checks the database and the schema marker.
export const dynamic = 'force-dynamic';
export const GET = () => new Response('ok', { headers: { 'cache-control': 'no-store' } });
