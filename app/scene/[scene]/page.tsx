import { notFound } from 'next/navigation';
import Home from '@/components/Home';
import { isScene, sceneIds } from '@/lib/scenes';

// 非默认场景同样静态输出，避免冷打开链接时先下载今州的大图。
export const dynamicParams = false;
export const metadata = { robots: { index: false, follow: true } };

export function generateStaticParams() {
    return sceneIds.map(scene => ({scene}));
}

export default async function ScenePage({params}: {params: Promise<{scene: string}>}) {
    const {scene} = await params;
    if (!isScene(scene)) notFound();
    return <Home initialScene={scene}/>;
}
