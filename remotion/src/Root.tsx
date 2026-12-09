import React from "react";
import { Composition } from "remotion";
import { TogoShort, TOGO_FRAMES } from "./videos/togo/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="TogoShort" component={TogoShort} durationInFrames={TOGO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
