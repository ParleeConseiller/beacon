import { motion } from 'motion/react';
import type { LayoutNode } from '@shared/types';
import { TileLeaf } from './TileLeaf';

interface MagnifyBackdropProps {
  node: LayoutNode;
}

/**
 * Renders the magnified tile full-size in place of the normal grid (rather than layered on top
 * of it — the underlying tree's other tiles aren't shown at all while magnified, since their
 * WebContentsViews are parked off-screen by the same gesture; see useLeafBoundsReporter). The
 * dim/blur here only needs to fill empty space, not obscure other services' live content.
 */
export function MagnifyBackdrop({ node }: MagnifyBackdropProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="absolute inset-0 z-10 bg-background/70 backdrop-blur-md"
    >
      <TileLeaf node={node} />
    </motion.div>
  );
}
