// 云端历史未启用。报告中的近 30 日只由日历和 UID 推算。
export function GET() {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export const POST = GET;
