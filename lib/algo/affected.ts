export interface NodeExposureInput {
  targetNodeId: string;
  targetArea: string;
  delayedSupplierIds: string[];
  supplierLinks: { buyerNode: string; sellerNode: string }[];
  peerNodes: {
    nodeId: string;
    name: string;
    area: string;
    onHand: number;
    rop: number;
  }[];
}

export interface AffectedFacilitiesResult {
  sharedSupplierNodes: { nodeId: string; name: string; area: string }[];
  cannotCoverLateralNodes: { nodeId: string; name: string; area: string }[];
  areasServed: string[];
}

/**
 * Part 4 of the Decision Brief ("Which facilities are affected"):
 * 1. Nodes sharing the delayed supplier
 * 2. Nodes whose own forecast/stock cannot cover a lateral request (onHand <= rop)
 * 3. Areas served by the affected nodes
 */
export function computeAffectedNodes(input: NodeExposureInput): AffectedFacilitiesResult {
  const delayedSet = new Set(input.delayedSupplierIds);
  const peerById = new Map(input.peerNodes.map((p) => [p.nodeId, p]));

  const sharedSupplierNodes: { nodeId: string; name: string; area: string }[] = [];
  const seenShared = new Set<string>();
  for (const link of input.supplierLinks) {
    if (
      link.buyerNode !== input.targetNodeId &&
      delayedSet.has(link.sellerNode) &&
      !seenShared.has(link.buyerNode)
    ) {
      const peer = peerById.get(link.buyerNode);
      if (peer) {
        seenShared.add(peer.nodeId);
        sharedSupplierNodes.push({
          nodeId: peer.nodeId,
          name: peer.name,
          area: peer.area,
        });
      }
    }
  }

  const cannotCoverLateralNodes = input.peerNodes
    .filter((p) => p.nodeId !== input.targetNodeId && p.onHand <= p.rop)
    .map((p) => ({ nodeId: p.nodeId, name: p.name, area: p.area }));

  const areas = new Set<string>([input.targetArea]);
  for (const n of sharedSupplierNodes) areas.add(n.area);

  return {
    sharedSupplierNodes: sharedSupplierNodes.slice(0, 6),
    cannotCoverLateralNodes: cannotCoverLateralNodes.slice(0, 6),
    areasServed: Array.from(areas),
  };
}
