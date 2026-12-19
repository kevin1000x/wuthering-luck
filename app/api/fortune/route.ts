import { getFortuneReport, isFortuneRequest } from '@/lib/fortune';

const headers = { 'Cache-Control': 'private, no-store' };

/** 匿名即时计算。UID 只用于本次请求，不写入日志、数据库或共享缓存。 */
export async function POST(request: Request) {
    const body: unknown = await request.json().catch(() => null);
    if (!isFortuneRequest(body)) {
        return Response.json({ error: '请检查 UID、日期和择时信息。' }, { status: 400, headers });
    }
    try {
        return Response.json(getFortuneReport(body), { headers });
    } catch {
        return Response.json({ error: '暂时无法求签，请稍后重试。' }, { status: 500, headers });
    }
}
