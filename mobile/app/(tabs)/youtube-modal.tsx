import React from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import YouTubeModal, { YT } from '../../src/music/YouTubeModal';

export default function YouTubeModalPage() {
  const router = useRouter();
  const { video } = useLocalSearchParams<{ video?: string }>();
  const parsed: YT | null = video ? JSON.parse(decodeURIComponent(video)) : null;

  const close = () => {
    router.back();
  };

  return <YouTubeModal video={parsed} onClose={close} />;
}
