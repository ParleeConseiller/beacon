import { motion } from 'motion/react';
import type { LayoutNode } from '@shared/types';
import { TileLeaf } from './TileLeaf';

interface MagnifyBackdropProps {
  node: LayoutNode;
}

/** Renders the magnified tile full-size in place of the normal grid; the other tiles aren't drawn, but
 *  their pages keep running. No background or blur here: the page is painted behind this element. */
export function MagnifyBackdrop({ node }: MagnifyBackdropProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="absolute inset-0 z-10"
    >
      <TileLeaf node={node} />
    </motion.div>
  );
}
