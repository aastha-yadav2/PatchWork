import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'PATCHWORK — Daily Circuit Repair Grid',
  });
};
