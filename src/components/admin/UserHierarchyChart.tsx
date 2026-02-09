import { useState, useMemo, useCallback } from "react";
import { useApp } from "@/context/AppContext";
import { User } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Users, Filter, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface HierarchyNode {
  user: User;
  children: HierarchyNode[];
}

interface Position {
  x: number;
  y: number;
}

interface NodeWithPosition extends HierarchyNode {
  position: Position;
  level: number;
}

export function UserHierarchyChart() {
  const { users } = useApp();
  const [viewMode, setViewMode] = useState<"team" | "collaborator">("collaborator");
  const [filterCount, setFilterCount] = useState(0);

  // Build hierarchy tree
  const buildHierarchy = useCallback((usersList: User[]): HierarchyNode[] => {
    const userMap = new Map<string, User>();
    const childrenMap = new Map<string, User[]>();

    usersList.forEach((user) => {
      userMap.set(user.id, user);
      childrenMap.set(user.id, []);
    });

    usersList.forEach((user) => {
      if (user.reportsTo) {
        const children = childrenMap.get(user.reportsTo) || [];
        children.push(user);
        childrenMap.set(user.reportsTo, children);
      }
    });

    const buildNode = (userId: string): HierarchyNode => {
      const user = userMap.get(userId);
      if (!user) {
        throw new Error(`User with id ${userId} not found`);
      }
      const children = (childrenMap.get(userId) || []).map((child) => buildNode(child.id));
      return { user, children };
    };

    const rootUsers = usersList.filter(
      (user) => !user.reportsTo || !userMap.has(user.reportsTo)
    );

    return rootUsers.map((user) => buildNode(user.id));
  }, []);

  const hierarchy = useMemo(() => buildHierarchy(users), [users, buildHierarchy]);

  // Calculate subtree width (for layout planning)
  const getSubtreeWidth = useCallback((node: HierarchyNode, nodeSpacing: number): number => {
    if (node.children.length === 0) {
      return 220; // Just the node width
    }
    const childrenWidth = node.children.reduce((sum, child) => sum + getSubtreeWidth(child, nodeSpacing), 0);
    const spacingWidth = (node.children.length - 1) * nodeSpacing;
    return Math.max(220, childrenWidth + spacingWidth);
  }, []);

  // Calculate positions for horizontal layout
  const calculatePositions = useCallback(
    (nodes: HierarchyNode[], level: number = 0, startX: number = 0, startY: number = 0): NodeWithPosition[] => {
      if (nodes.length === 0) return [];

      const levelHeight = 200; // Vertical spacing between levels
      const nodeSpacing = 280; // Horizontal spacing between nodes
      
      const result: NodeWithPosition[] = [];
      let currentX = startX;

      nodes.forEach((node) => {
        const y = startY + level * levelHeight;
        let x = currentX;

        // Calculate positions for children first
        if (node.children.length > 0) {
          const childrenPositions: NodeWithPosition[] = [];
          let childX = currentX;

          node.children.forEach((child) => {
            const childSubtreeWidth = getSubtreeWidth(child, nodeSpacing);
            const childPositions = calculatePositions(
              [child],
              level + 1,
              childX,
              startY
            );
            childrenPositions.push(...childPositions);
            
            // Find the rightmost position of this child's subtree
            const rightmostX = childPositions.reduce((max, pos) => 
              Math.max(max, pos.position.x + 220), childX
            );
            childX = rightmostX + nodeSpacing;
          });

          // Center parent over children
          if (childrenPositions.length > 0) {
            const firstChildX = childrenPositions[0].position.x;
            const lastChildX = childrenPositions[childrenPositions.length - 1].position.x;
            x = (firstChildX + lastChildX) / 2;
          }

          // Add parent
          result.push({
            ...node,
            position: { x, y },
            level,
          });

          // Add children
          result.push(...childrenPositions);

          // Update currentX for next sibling
          const subtreeWidth = getSubtreeWidth(node, nodeSpacing);
          currentX = currentX + subtreeWidth + nodeSpacing;
        } else {
          // Leaf node
          result.push({
            ...node,
            position: { x, y },
            level,
          });
          currentX = x + 220 + nodeSpacing;
        }
      });

      return result;
    },
    [getSubtreeWidth]
  );

  const positionedNodes = useMemo(() => {
    return calculatePositions(hierarchy);
  }, [hierarchy, calculatePositions]);

  // Get all connections (parent to child)
  const connections = useMemo(() => {
    const conns: Array<{ from: Position; to: Position; count: number; teamCirclePos?: Position }> = [];
    
    const addConnections = (node: NodeWithPosition) => {
      if (node.children.length > 0) {
        const childNodes = node.children.map((child) =>
          positionedNodes.find((n) => n.user.id === child.user.id)
        ).filter(Boolean) as NodeWithPosition[];

        if (childNodes.length > 0) {
          // Calculate midpoint for team count circle
          const firstChild = childNodes[0];
          const lastChild = childNodes[childNodes.length - 1];
          const midY = node.position.y + 100; // Halfway between parent and children
          const midX = (firstChild.position.x + lastChild.position.x) / 2;
          const teamCirclePos = { x: midX, y: midY };

          // Line from parent to team circle
          conns.push({
            from: { x: node.position.x + 110, y: node.position.y + 100 },
            to: teamCirclePos,
            count: node.children.length,
            teamCirclePos: { x: teamCirclePos.x, y: teamCirclePos.y },
          });

          // Lines from team circle to each child
          childNodes.forEach((child) => {
            conns.push({
              from: teamCirclePos,
              to: { x: child.position.x + 110, y: child.position.y },
              count: 0,
            });
            addConnections(child);
          });
        }
      }
    };

    positionedNodes
      .filter((node) => node.level === 0)
      .forEach((root) => addConnections(root));

    return conns;
  }, [positionedNodes]);

  // Calculate SVG dimensions and center offset
  const { svgDimensions, centerOffset } = useMemo(() => {
    if (positionedNodes.length === 0) return { svgDimensions: { width: 0, height: 0 }, centerOffset: 0 };
    
    const minX = Math.min(...positionedNodes.map((n) => n.position.x));
    const maxX = Math.max(...positionedNodes.map((n) => n.position.x)) + 220;
    const maxY = Math.max(...positionedNodes.map((n) => n.position.y)) + 150;
    
    const totalWidth = maxX - minX;
    const centerOffset = -minX + Math.max(0, (1200 - totalWidth) / 2);
    
    return {
      svgDimensions: {
        width: Math.max(1200, totalWidth + 100),
        height: Math.max(600, maxY),
      },
      centerOffset,
    };
  }, [positionedNodes]);

  const totalUsers = users.length;

  return (
    <div className="w-full h-full flex flex-col">
      {/* Header with total count */}
      <div className="flex justify-center mb-6">
        <div className="text-lg font-medium text-foreground">
          Total: {totalUsers} {totalUsers === 1 ? "collaborator" : "collaborators"}
        </div>
      </div>

      {/* Chart Container */}
      <div className="flex-1 relative overflow-auto bg-gradient-to-br from-background via-background to-muted/20">
        {/* Grid background pattern */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `radial-gradient(circle, hsl(var(--primary) / 0.15) 1px, transparent 1px)`,
            backgroundSize: "20px 20px",
          }}
        />

        {positionedNodes.length > 0 ? (
          <div className="relative" style={{ width: svgDimensions.width, height: svgDimensions.height, margin: "0 auto" }}>
            {/* SVG for connections */}
            <svg
              className="absolute inset-0 pointer-events-none"
              width={svgDimensions.width}
              height={svgDimensions.height}
            >
              {connections.map((conn, idx) => {
                // Draw line from parent to team count circle
                if (conn.count > 0 && conn.teamCirclePos) {
                  return (
                    <g key={`conn-${idx}`}>
                      {/* Vertical line from parent down to team circle */}
                      <line
                        x1={conn.from.x + centerOffset}
                        y1={conn.from.y}
                        x2={conn.teamCirclePos.x + centerOffset}
                        y2={conn.teamCirclePos.y}
                        stroke="hsl(var(--primary))"
                        strokeWidth="2"
                      />
                      {/* Team count circle */}
                      <circle
                        cx={conn.teamCirclePos.x + centerOffset}
                        cy={conn.teamCirclePos.y}
                        r="16"
                        fill="white"
                        stroke="hsl(var(--primary))"
                        strokeWidth="2"
                      />
                      <text
                        x={conn.teamCirclePos.x + centerOffset}
                        y={conn.teamCirclePos.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="text-xs font-semibold fill-primary"
                        style={{ fontSize: "12px" }}
                      >
                        {conn.count}
                      </text>
                    </g>
                  );
                } else if (conn.count === 0) {
                  // Draw line from team count circle to child
                  return (
                    <line
                      key={`conn-${idx}`}
                      x1={conn.from.x + centerOffset}
                      y1={conn.from.y}
                      x2={conn.to.x + centerOffset}
                      y2={conn.to.y}
                      stroke="hsl(var(--primary))"
                      strokeWidth="2"
                    />
                  );
                }
                return null;
              })}
            </svg>

            {/* User Cards */}
            {positionedNodes.map((node) => (
              <div
                key={node.user.id}
                className="absolute"
                style={{
                  left: `${node.position.x + centerOffset}px`,
                  top: `${node.position.y}px`,
                }}
              >
                <Card className="w-[220px] rounded-xl shadow-sm hover:shadow-md transition-shadow border border-border/50 bg-card/95 backdrop-blur-sm">
                  <div className="p-4">
                    <div className="flex items-start gap-3 mb-3">
                      <Avatar className="w-12 h-12 flex-shrink-0 border-2 border-primary/20">
                        <AvatarImage src={node.user.avatarUrl} />
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                          {node.user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">
                          {node.user.name}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {node.user.designation || node.user.role}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs text-primary hover:text-primary hover:bg-primary/10"
                    >
                      Details
                    </Button>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Users className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No users found</p>
          </div>
        )}
      </div>

      {/* Filter/View Toggle Bar */}
      <div className="flex items-center justify-center gap-3 mt-6 pb-4">
        <Button
          variant={viewMode === "team" ? "default" : "secondary"}
          size="sm"
          onClick={() => setViewMode("team")}
          className={cn(
            "gap-2",
            viewMode === "team" && "bg-primary text-primary-foreground"
          )}
        >
          <Users className="w-4 h-4" />
          View by Team
        </Button>
        <Button
          variant={viewMode === "collaborator" ? "default" : "secondary"}
          size="sm"
          onClick={() => setViewMode("collaborator")}
          className={cn(
            "gap-2",
            viewMode === "collaborator" && "bg-primary text-primary-foreground"
          )}
        >
          <UserIcon className="w-4 h-4" />
          View by Collaborator
        </Button>
        <Button
          variant={filterCount > 0 ? "default" : "secondary"}
          size="sm"
          onClick={() => {
            // TODO: Implement filter functionality
            setFilterCount(filterCount > 0 ? 0 : 1);
          }}
          className={cn(
            "gap-2",
            filterCount > 0 && "bg-primary text-primary-foreground"
          )}
        >
          <Filter className="w-4 h-4" />
          Filter {filterCount > 0 && `(${filterCount})`}
        </Button>
      </div>
    </div>
  );
}

