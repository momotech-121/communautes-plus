import { Composition, Still } from "remotion";
import { DUREE_TOTALE } from "./calage";
import { CommunautesPlus } from "./Composition";
import { Miniature } from "./miniature";
import { FPS, HAUTEUR, LARGEUR } from "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CommunautesPlus" component={CommunautesPlus} durationInFrames={DUREE_TOTALE} fps={FPS} width={LARGEUR} height={HAUTEUR} />
    <Still id="Miniature" component={Miniature} width={LARGEUR} height={HAUTEUR} />
  </>
);
