export const ItemTypes = {
  TILE: 'tile',
} as const;

export interface TileDragItem {
  nodeId: string;
}
