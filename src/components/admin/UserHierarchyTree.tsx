import { useState, useMemo, useCallback } from "react";
import { useApp } from "@/context/AppContext";
import { User, Role } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { GripVertical, Users, UserPlus, MoreVertical, UserMinus } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiService } from "@/lib/api";
import { toast } from "sonner";

interface HierarchyNode {
  user: User;
  children: HierarchyNode[];
}

const roleVariantMap: Record<Role, "admin" | "secondary" | "manager" | "teamlead" | "member"> = {
  Admin: "admin",
  Auditor: "secondary",
  Manager: "manager",
  TeamLead: "teamlead",
  Member: "member",
};

const roleOrder: Record<Role, number> = {
  Admin: 0,
  Auditor: 1,
  Manager: 2,
  TeamLead: 3,
  Member: 4,
};

export function UserHierarchyTree() {
  const { users, dispatch, currentUserId } = useApp();
  const [draggedUserId, setDraggedUserId] = useState<string | null>(null);
  const [targetUserId, setTargetUserId] = useState<string | null>(null);

  // Build hierarchy tree
  const buildHierarchy = useCallback((usersList: User[]): HierarchyNode[] => {
    const userMap = new Map<string, User>();
    const childrenMap = new Map<string, User[]>();

    // Create user map and initialize children map
    usersList.forEach((user) => {
      userMap.set(user.id, user);
      childrenMap.set(user.id, []);
    });

    // Build parent-child relationships
    usersList.forEach((user) => {
      if (user.reportsTo) {
        const children = childrenMap.get(user.reportsTo) || [];
        children.push(user);
        childrenMap.set(user.reportsTo, children);
      }
    });

    // Build tree structure
    const buildNode = (userId: string): HierarchyNode => {
      const user = userMap.get(userId);
      if (!user) {
        // Safety check - if user not found, return a minimal node
        throw new Error(`User with id ${userId} not found`);
      }
      const children = (childrenMap.get(userId) || [])
        .sort((a, b) => (roleOrder[a.role] ?? 999) - (roleOrder[b.role] ?? 999))
        .map((child) => buildNode(child.id));

      return { user, children };
    };

    // Find root nodes (users with no reportsTo or reportsTo doesn't exist)
    const rootUsers = usersList
      .filter((user) => !user.reportsTo || !userMap.has(user.reportsTo))
      .sort((a, b) => (roleOrder[a.role] ?? 999) - (roleOrder[b.role] ?? 999));

    return rootUsers.map((user) => buildNode(user.id));
  }, []);

  const hierarchy = useMemo(() => buildHierarchy(users), [users, buildHierarchy]);

  // Get available managers and team leads for assignment
  const getAvailableManagers = useCallback((excludeUserId?: string): User[] => {
    return users
      .filter(
        (user) =>
          user.id !== excludeUserId &&
          (user.role === "Manager" || user.role === "Admin") &&
          user.status === "active"
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users]);

  const getAvailableTeamLeads = useCallback((excludeUserId?: string): User[] => {
    return users
      .filter(
        (user) =>
          user.id !== excludeUserId &&
          (user.role === "TeamLead" || user.role === "Manager" || user.role === "Admin") &&
          user.status === "active"
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users]);

  // Update user hierarchy
  const updateUserHierarchy = useCallback(
    async (userId: string, reportsTo: string | null) => {
      try {
        const user = users.find((u) => u.id === userId);
        if (!user) return;

        // Prevent circular references
        if (reportsTo === userId) {
          toast.error("A user cannot report to themselves");
          return;
        }

        // Check for circular reference
        let current = reportsTo;
        while (current) {
          const checkUser = users.find((u) => u.id === current);
          if (!checkUser) break;
          if (checkUser.reportsTo === userId) {
            toast.error("Cannot create circular reporting structure");
            return;
          }
          current = checkUser.reportsTo;
        }

        // Update via API
        // Send null explicitly to remove reporting relationship, or the userId to assign
        const updatedUser = { ...user, reportsTo: reportsTo ?? null };
        await apiService.updateUser(updatedUser);

        // Update local state
        dispatch({ type: "UPDATE_USER", payload: updatedUser });
        toast.success(`Updated ${user.name}'s reporting structure`);
      } catch (error: any) {
        console.error("Error updating hierarchy:", error);
        toast.error(error.message || "Failed to update hierarchy");
      }
    },
    [users, dispatch]
  );

  // Handle drag end
  const handleDragEnd = useCallback(
    (result: DropResult) => {
      setDraggedUserId(null);
      setTargetUserId(null);

      if (!result.destination) return;

      const draggedUserId = result.draggableId;
      const targetUserId = result.destination.droppableId;

      if (draggedUserId === targetUserId) return;

      // Find the target user
      const targetUser = users.find((u) => u.id === targetUserId);
      if (!targetUser) return;

      // Only allow dropping on Managers, TeamLeads, or Admins
      if (
        targetUser.role !== "Manager" &&
        targetUser.role !== "TeamLead" &&
        targetUser.role !== "Admin"
      ) {
        toast.error("Users can only report to Managers, Team Leads, or Admins");
        return;
      }

      updateUserHierarchy(draggedUserId, targetUserId);
    },
    [users, updateUserHierarchy]
  );

  const handleDragStart = useCallback((start: any) => {
    setDraggedUserId(start.draggableId);
  }, []);

  const handleDragUpdate = useCallback((update: any) => {
    if (update.destination) {
      setTargetUserId(update.destination.droppableId);
    } else {
      setTargetUserId(null);
    }
  }, []);

  // Render user card
  const renderUserCard = useCallback(
    (node: HierarchyNode, level: number = 0, index: number = 0) => {
      const { user } = node;
      const isDragging = draggedUserId === user.id;
      const isTarget = targetUserId === user.id;
      const canHaveReports =
        user.role === "Manager" || user.role === "TeamLead" || user.role === "Admin";
      
      // Safety check for role variant
      const roleVariant = roleVariantMap[user.role] || "secondary";

      return (
        <div key={user.id} className="flex flex-col items-center">
          <Draggable draggableId={user.id} index={index}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.draggableProps}
                className={cn(
                  "w-64 mb-4 transition-all",
                  isDragging && "opacity-50",
                  snapshot.isDragging && "shadow-lg scale-105 z-50"
                )}
              >
                <Card
                  className={cn(
                    "relative",
                    isTarget && canHaveReports && "ring-2 ring-primary ring-offset-2",
                    canHaveReports && "border-2 border-dashed border-primary/30"
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Avatar className="w-10 h-10 flex-shrink-0">
                          <AvatarImage src={user.avatarUrl} />
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {user.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-sm font-semibold truncate">
                            {user.name}
                          </CardTitle>
                          {user.designation && (
                            <p className="text-xs text-muted-foreground truncate">
                              {user.designation}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <div {...provided.dragHandleProps} className="cursor-grab active:cursor-grabbing">
                          <GripVertical className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {user.role !== "Manager" && user.role !== "TeamLead" && (
                              <>
                                {getAvailableManagers(user.id).length > 0 && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const manager = getAvailableManagers(user.id)[0];
                                      updateUserHierarchy(user.id, manager.id);
                                    }}
                                  >
                                    <UserPlus className="w-4 h-4 mr-2" />
                                    Assign Manager
                                  </DropdownMenuItem>
                                )}
                                {getAvailableTeamLeads(user.id).length > 0 && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const teamLead = getAvailableTeamLeads(user.id)[0];
                                      updateUserHierarchy(user.id, teamLead.id);
                                    }}
                                  >
                                    <UserPlus className="w-4 h-4 mr-2" />
                                    Assign Team Lead
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                            {user.reportsTo && (
                              <DropdownMenuItem
                                onClick={() => updateUserHierarchy(user.id, null)}
                                className="text-destructive"
                              >
                                <UserMinus className="w-4 h-4 mr-2" />
                                Remove Reporting
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant={roleVariant} className="text-xs">
                        {user.role}
                      </Badge>
                      {user.reportsTo && (
                        <span className="text-xs text-muted-foreground">
                          Reports to: {users.find((u) => u.id === user.reportsTo)?.name || "Unknown"}
                        </span>
                      )}
                    </div>
                  </CardHeader>
                </Card>
              </div>
            )}
          </Draggable>

          {/* Render children */}
          {node.children.length > 0 && (
            <div className="flex flex-col items-center mt-2">
              <div className="w-px h-4 bg-border" />
              <Droppable droppableId={user.id} isDropDisabled={!canHaveReports}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn(
                      "flex flex-col items-center min-h-[50px] p-2 rounded-lg transition-colors",
                      snapshot.isDraggingOver && canHaveReports && "bg-primary/10",
                      !canHaveReports && "opacity-50"
                    )}
                  >
                    {node.children.map((child, childIndex) =>
                      renderUserCard(child, level + 1, childIndex)
                    )}
                    {provided.placeholder}
                    {snapshot.isDraggingOver && canHaveReports && (
                      <div className="text-xs text-primary mt-2">
                        Drop here to assign reporting
                      </div>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          )}
        </div>
      );
    },
    [draggedUserId, targetUserId, users, getAvailableManagers, getAvailableTeamLeads, updateUserHierarchy]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Users className="w-5 h-5" />
            User Hierarchy
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Drag users to assign reporting structure. Only Managers, Team Leads, and Admins can have direct reports.
          </p>
        </div>
      </div>

      <DragDropContext
        onDragEnd={handleDragEnd}
        onDragStart={handleDragStart}
        onDragUpdate={handleDragUpdate}
      >
        <Droppable droppableId="root" type="USER">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="flex flex-wrap gap-8 justify-center p-6 bg-muted/30 rounded-lg min-h-[400px]"
            >
              {hierarchy.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-center">
                  <Users className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No users found</p>
                </div>
              ) : (
                hierarchy.map((node, index) => (
                  <div key={node.user.id} className="flex flex-col items-center">
                    {renderUserCard(node, 0, index)}
                  </div>
                ))
              )}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
}

