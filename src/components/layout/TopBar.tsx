import { useState, useRef, useEffect, useMemo } from "react";
import { X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Role } from "@/types";
import { Search, ChevronDown, User, Settings, LogOut, Bell, AlertCircle, CheckCircle2, Menu } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProfileEditModal } from "@/components/profile/ProfileEditModal";
import { format } from "date-fns";
import { Ticket } from "@/types";

const roleVariantMap: Record<Role, "admin" | "secondary" | "manager" | "teamlead" | "member"> = {
  Admin: "admin",
  Auditor: "secondary",
  Manager: "manager",
  TeamLead: "teamlead",
  Member: "member",
};

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/board": "Board",
  "/tickets": "Tickets",
  "/calendar": "Calendar",
  "/team": "Team",
  "/mpr": "Monthly Progress Report",
  "/settings": "Settings",
};

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentRole, dispatch, getCurrentUser, tickets, currentUserId, logout, getCommentsByTicketId } = useApp();
  const currentUser = getCurrentUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [clearedNotifications, setClearedNotifications] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLDivElement>(null);

  // Load cleared notifications from localStorage
  useEffect(() => {
    if (currentUserId) {
      const stored = localStorage.getItem(`clearedNotifications_${currentUserId}`);
      if (stored) {
        try {
          const cleared = JSON.parse(stored) as string[];
          setClearedNotifications(new Set(cleared));
        } catch (e) {
          // Invalid data, ignore
        }
      }
    } else {
      setClearedNotifications(new Set());
    }
  }, [currentUserId]);

  const pageTitle = pageTitles[location.pathname] || "Flowqet";
  const roles: Role[] = ["Admin", "Auditor", "Manager", "TeamLead", "Member"];

  // Filter tickets for search suggestions
  const searchResults = searchQuery
    ? tickets
        .filter(
          (t) =>
            t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.description.toLowerCase().includes(searchQuery.toLowerCase())
        )
        .slice(0, 5)
    : [];

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/tickets?search=${encodeURIComponent(searchQuery)}`);
      setSearchQuery("");
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearchSubmit(e);
    }
  };

  // Get last name from full name
  const getLastName = (fullName?: string) => {
    if (!fullName) return "";
    const nameParts = fullName.trim().split(/\s+/);
    return nameParts.length > 1 ? nameParts[nameParts.length - 1] : fullName;
  };

  // Calculate notifications
  const notifications = useMemo(() => {
    if (!currentUserId) return [];
    
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const notificationList: Array<{
      id: string;
      type: "new_task" | "overdue" | "comment";
      ticket: Ticket;
      message: string;
      timestamp: string;
    }> = [];

    // Get user's assigned tickets
    const userTickets = tickets.filter(t => t.assigneeId === currentUserId);

    // New tasks (assigned in last 7 days)
    userTickets.forEach(ticket => {
      const createdAt = new Date(ticket.createdAt);
      const updatedAt = new Date(ticket.updatedAt);
      const wasRecentlyAssigned = updatedAt > createdAt && updatedAt > sevenDaysAgo;
      const isNew = createdAt > sevenDaysAgo;
      
      if (isNew || wasRecentlyAssigned) {
        notificationList.push({
          id: `new-${ticket.id}`,
          type: "new_task",
          ticket,
          message: `New task assigned: ${ticket.key}`,
          timestamp: ticket.createdAt,
        });
      }
    });

    // Overdue tasks
    userTickets.forEach(ticket => {
      if (ticket.dueDate && ticket.status !== "Done") {
        const dueDate = new Date(ticket.dueDate);
        if (dueDate < now) {
          notificationList.push({
            id: `overdue-${ticket.id}`,
            type: "overdue",
            ticket,
            message: `Overdue: ${ticket.key}`,
            timestamp: ticket.dueDate,
          });
        }
      }
    });

    // Recent comments on user's tickets (excluding user's own comments)
    userTickets.forEach(ticket => {
      const ticketComments = getCommentsByTicketId(ticket.id);
      ticketComments.forEach(comment => {
        if (comment.userId !== currentUserId) {
          const commentDate = new Date(comment.createdAt);
          if (commentDate > sevenDaysAgo) {
            notificationList.push({
              id: `comment-${comment.id}`,
              type: "comment",
              ticket,
              message: `New comment on ${ticket.key}`,
              timestamp: comment.createdAt,
            });
          }
        }
      });
    });

    // Sort by timestamp (newest first)
    return notificationList.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [tickets, currentUserId, getCommentsByTicketId]);

  // Filter out cleared notifications
  const unreadNotifications = useMemo(() => {
    return notifications.filter(n => !clearedNotifications.has(n.id));
  }, [notifications, clearedNotifications]);

  const notificationCount = unreadNotifications.length;

  // Clear a single notification
  const clearNotification = (notificationId: string) => {
    if (!currentUserId) return;
    const newCleared = new Set(clearedNotifications);
    newCleared.add(notificationId);
    setClearedNotifications(newCleared);
    localStorage.setItem(`clearedNotifications_${currentUserId}`, JSON.stringify(Array.from(newCleared)));
  };

  // Clear all notifications
  const clearAllNotifications = () => {
    if (!currentUserId) return;
    const allIds = notifications.map(n => n.id);
    const newCleared = new Set([...clearedNotifications, ...allIds]);
    setClearedNotifications(newCleared);
    localStorage.setItem(`clearedNotifications_${currentUserId}`, JSON.stringify(Array.from(newCleared)));
  };

  return (
    <header className="h-14 md:h-16 bg-card border-b border-border flex items-center justify-between px-2 md:px-6 gap-2 md:gap-4">
      {/* Left: Mobile menu button and Page title */}
      <div className="flex items-center gap-1 md:gap-2 flex-1 min-w-0">
        {/* Mobile menu button */}
        <Button
          variant="ghost"
          size="sm"
          className="md:hidden h-9 w-9 p-0"
          onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
        >
          <Menu className="w-5 h-5" />
        </Button>
        <div className="flex items-center gap-1 md:gap-2 min-w-0">
          <h1 className="text-sm md:text-lg font-semibold text-foreground truncate">{pageTitle}</h1>
          {currentRole && pageTitle === "Dashboard" && (
            <>
              <span className="text-muted-foreground hidden sm:inline">/</span>
              <span className="text-xs md:text-sm text-muted-foreground hidden sm:inline">{currentRole}</span>
            </>
          )}
        </div>
      </div>

      {/* Center: Search - Hidden on mobile, optimized for tablet/desktop */}
      <div ref={searchRef} className="hidden md:flex flex-1 max-w-md mx-4 relative">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search tickets..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => setShowSearchResults(true)}
            className="pl-10 bg-background"
          />
        </form>
        {/* Search suggestions dropdown */}
        {showSearchResults && searchQuery && searchResults.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto">
            {searchResults.map((ticket) => (
              <div
                key={ticket.id}
                onClick={() => {
                  navigate(`/tickets?search=${encodeURIComponent(searchQuery)}`);
                  setSearchQuery("");
                  setShowSearchResults(false);
                }}
                className="p-3 hover:bg-accent cursor-pointer border-b border-border last:border-0"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">{ticket.key}</p>
                    <p className="text-xs text-muted-foreground truncate">{ticket.title}</p>
                  </div>
                </div>
              </div>
            ))}
            <div
              onClick={() => {
                handleSearchSubmit({ preventDefault: () => {} } as React.FormEvent);
                setShowSearchResults(false);
              }}
              className="p-3 hover:bg-accent cursor-pointer border-t border-border bg-accent/50"
            >
              <p className="text-sm font-medium text-primary text-center">
                View all results ({tickets.filter((t) =>
                  t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.key.toLowerCase().includes(searchQuery.toLowerCase())
                ).length})
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right: Role switcher, Notifications and user */}
      <div className="flex items-center gap-2 md:gap-4">
        {/* Role Switcher - Admin Only, Hidden on mobile */}
        {/* Auditor doesn't see role switcher */}
        {currentUser?.role === 'Admin' && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2 hidden md:flex">
              <Badge variant={roleVariantMap[currentRole]} className="text-xs">
                {currentRole}
              </Badge>
              <ChevronDown className="w-3 h-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-popover">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
                Switch Role (Demo - Admin Only)
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {roles.map((role) => (
              <DropdownMenuItem
                key={role}
                onClick={() => dispatch({ type: "SET_ROLE", payload: role })}
                className={currentRole === role ? "bg-accent" : ""}
              >
                <Badge variant={roleVariantMap[role]} className="mr-2">
                  {role}
                </Badge>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        )}

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="relative">
              <Bell className="w-5 h-5" />
              {notificationCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                  {notificationCount > 9 ? "9+" : notificationCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 bg-popover">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Notifications</span>
              <div className="flex items-center gap-2">
                {notificationCount > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {notificationCount} new
                  </Badge>
                )}
                {unreadNotifications.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearAllNotifications();
                    }}
                  >
                    Clear all
                  </Button>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {unreadNotifications.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No new notifications
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                {unreadNotifications.map((notification) => (
                  <DropdownMenuItem
                    key={notification.id}
                    className="p-0"
                    onSelect={(e) => e.preventDefault()}
                  >
                    <div
                      className="flex items-start gap-2 w-full p-3 cursor-pointer hover:bg-accent rounded-sm group"
                    >
                      <div
                        onClick={() => {
                          navigate(`/tickets?search=${notification.ticket.key}`);
                        }}
                        className="flex items-start gap-2 flex-1 min-w-0"
                      >
                        {notification.type === "new_task" && (
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" />
                        )}
                        {notification.type === "overdue" && (
                          <AlertCircle className="w-4 h-4 mt-0.5 text-destructive flex-shrink-0" />
                        )}
                        {notification.type === "comment" && (
                          <Bell className="w-4 h-4 mt-0.5 text-blue-500 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {notification.message}
                          </p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {notification.ticket.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(notification.timestamp), "MMM d, h:mm a")}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 flex-shrink-0 opacity-0 group-hover:opacity-100 hover:bg-destructive/10 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearNotification(notification.id);
                        }}
                        title="Clear notification"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2">
              <Avatar className="w-7 h-7">
                <AvatarImage src={currentUser?.avatarUrl} />
                <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                  {getLastName(currentUser?.name)?.charAt(0) || currentUser?.name?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium hidden lg:inline">
                {getLastName(currentUser?.name)}
              </span>
              <ChevronDown className="w-3 h-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-popover">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{currentUser?.name}</p>
                <p className="text-xs text-muted-foreground">{currentUser?.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setProfileModalOpen(true)}>
              <User className="w-4 h-4 mr-2" />
              Edit Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                logout();
                // Small delay to ensure state is cleared
                setTimeout(() => {
                  navigate("/login", { replace: true });
                }, 100);
              }}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ProfileEditModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
      />
    </header>
  );
}
