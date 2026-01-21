import React from 'react';
import { Composition } from 'remotion';
import { ProductVideoComposition, calculateTotalDuration } from './compositions/ProductVideo';
import type { ProductVideoProps, SceneConfig } from './types';

// Placeholder composition component
const PlaceholderComposition: React.FC = () => {
  return (
    <div style={{
      flex: 1,
      backgroundColor: '#000',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      fontSize: 60,
      color: 'white',
    }}>
      Remotion Setup Complete
    </div>
  );
};

// Default props for ProductVideo composition
const defaultProductVideoProps: ProductVideoProps = {
  scenes: [
    {
      videoUrl: 'https://example.com/scene1.mp4',
      durationInFrames: 150, // 5 seconds at 30fps
    },
    {
      videoUrl: 'https://example.com/scene2.mp4',
      durationInFrames: 150,
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Placeholder"
        component={PlaceholderComposition}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="ProductVideo"
        component={ProductVideoComposition}
        durationInFrames={calculateTotalDuration(defaultProductVideoProps.scenes || [])}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultProductVideoProps}
      />
    </>
  );
};
