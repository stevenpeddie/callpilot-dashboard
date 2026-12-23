"use client"

import { tidyLabel } from "@/lib/utils"
import { useState, useEffect } from "react"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileText, Eye, User, Calendar, Clock, PhoneIncoming, PhoneOutgoing, Trash2, AlertCircle, Settings2 } from "lucide-react"
import { interviewService } from "@/services/interview-service"
import { LoaderOverlay } from "@/components/auth/loader-overlay"
import { ToastNotification } from "@/components/auth/toast-notification"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Label } from "@/components/ui/label"
import { useRouter, useSearchParams } from "next/navigation"

interface ConversationMessage {
    role: string
    content: string
    timestamp: string
}

interface CallLog {
    id: number
    uid: string
    created_at: string
    updated_at: string
    from_number: string | null
    to_number: string | null
    state: string // "INCOMING" | "OUTGOING"
    duration: string | null
    call_status: string
    conversation_json: ConversationMessage[] | null
    organization: number
}

interface CallLogConfig {
    action: string
    delete_hours: number | string | null
}

const DAY_OPTIONS = [
    { label: "5 days", value: 5 },
    { label: "30 days", value: 30 },
    { label: "60 days", value: 60 },
    { label: "90 days", value: 90 },
]

export function CallLogsContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [totalCount, setTotalCount] = useState(0)

    const pageParam = searchParams.get("page")
    const currentPage = pageParam ? Number(pageParam) : 1
    const pageSize = 20
    const totalPages = Math.ceil(totalCount / pageSize)

    const [callLogs, setCallLogs] = useState<CallLog[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [activeTab, setActiveTab] = useState<"All" | "Incoming" | "Outgoing">("All")
    const [error, setError] = useState("")
    const [selectedCall, setSelectedCall] = useState<CallLog | null>(null)
    const [isModalOpen, setIsModalOpen] = useState(false)

    // Delete states
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)
    const [logToDelete, setLogToDelete] = useState<CallLog | null>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)

    // Config states
    const [isConfigModalOpen, setIsConfigModalOpen] = useState(false)
    const [config, setConfig] = useState<CallLogConfig>({
        action: "CUSTOM_DELETE",
        delete_hours: 120
    })
    const [isConfigLoading, setIsConfigLoading] = useState(false)
    const [configError, setConfigError] = useState<string | null>(null)

    const [toast, setToast] = useState<{
        title: string
        description: string
        variant: "default" | "destructive"
    } | null>(null)

    const handlePageChange = (newPage: number) => {
        if (newPage < 1 || newPage > totalPages) return
        const params = new URLSearchParams(searchParams.toString())
        params.set("page", String(newPage))
        router.push(`?${params.toString()}`)
    }

    const renderPageNumbers = () => {
        const pages = []
        const maxVisible = 5
        let startPage = Math.max(1, currentPage - 2)
        let endPage = Math.min(totalPages, startPage + maxVisible - 1)

        if (endPage - startPage + 1 < maxVisible) {
            startPage = Math.max(1, endPage - maxVisible + 1)
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(
                <Button
                    key={i}
                    variant={currentPage === i ? "default" : "outline"}
                    size="sm"
                    className={`h-9 w-9 rounded-xl font-semibold transition-all duration-200 cursor-pointer ${
                        currentPage === i
                            ? "bg-primary text-white shadow-md shadow-primary/20 scale-105"
                            : "hover:bg-gray-100 dark:hover:bg-gray-800 border-gray-200 dark:border-gray-700"
                    }`}
                    onClick={() => handlePageChange(i)}
                >
                    {i}
                </Button>
            )
        }
        return pages
    }

    useEffect(() => {
        fetchCallLogs()
    }, [searchParams, currentPage])

    const fetchCallLogs = async () => {
        try {
            setIsLoading(true)
            const response = await interviewService.getCallLogs(currentPage)
            setCallLogs(response.data.results || [])
            setTotalCount(response.data.count || 0)
        } catch (err: any) {
            console.error("Error fetching call logs:", err)
            const errorMessage = err.response?.data?.error || err.message || "Failed to fetch call logs"
            setError(errorMessage)
            setToast({
                title: "Error",
                description: errorMessage,
                variant: "destructive",
            })
        } finally {
            setIsLoading(false)
        }
    }

    const fetchConfig = async () => {
        try {
            setIsConfigLoading(true)
            const response = await interviewService.getCallLogConfig()
            if (response.data) {
                setConfig({
                    action: "CUSTOM_DELETE",
                    delete_hours: response.data.delete_hours !== null ? response.data.delete_hours : 120
                })
            }
        } catch (err: any) {
            console.error("Error fetching config:", err)
        } finally {
            setIsConfigLoading(false)
        }
    }

    const handleUpdateConfig = async () => {
        try {
            setIsConfigLoading(true)
            setConfigError(null)
            const payload = {
                action: config.action,
                delete_hours: config.action === "CUSTOM_DELETE" ? (config.delete_hours !== null ? Number(config.delete_hours) : null) : null
            }
            await interviewService.updateCallLogConfig(payload)

            setToast({
                title: "Success",
                description: "Configuration updated successfully",
                variant: "default",
            })
            setIsConfigModalOpen(false)
        } catch (err: any) {
            console.error("Error updating config:", err)
            const errorMessage = err.response?.data?.detail || err.response?.data?.error || err.message || "Failed to update configuration"
            setConfigError(errorMessage)
        } finally {
            setIsConfigLoading(false)
        }
    }

    const handleDeleteCallLog = async () => {
        if (!logToDelete) return

        try {
            setIsDeleting(true)
            setDeleteError(null)
            await interviewService.deleteCallLog(logToDelete.uid)

            setToast({
                title: "Success",
                description: "Call log deleted successfully",
                variant: "default",
            })

            setIsDeleteConfirmOpen(false)
            setLogToDelete(null)
            fetchCallLogs()
        } catch (err: any) {
            console.error("Error deleting call log:", err)
            const errorMessage = err.response?.data?.detail || err.response?.data?.error || err.message || "Failed to delete call log"
            setDeleteError(errorMessage)
        } finally {
            setIsDeleting(false)
        }
    }

    const handleViewConversation = (call: CallLog) => {
        setSelectedCall(call)
        setIsModalOpen(true)
    }

    const formatTimestamp = (timestamp: string) => {
        return new Date(timestamp).toLocaleString('en-GB')
    }

    const filteredCallLogs = callLogs.filter(log => {
        if (activeTab === "All") return true
        if (activeTab === "Incoming") return log.state === "INCOMING"
        if (activeTab === "Outgoing") return log.state === "OUTGOING"
        return true
    })

    return (
        <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-gray-950">
            <LoaderOverlay isLoading={isLoading || isDeleting || (isConfigLoading && isConfigModalOpen)} />

            {toast && (
                <ToastNotification
                    title={toast.title}
                    description={toast.description}
                    variant={toast.variant}
                    onClose={() => setToast(null)}
                />
            )}

            <div className="p-4 md:p-8 space-y-8">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-semibold text-foreground tracking-tight">Call Activity</h1>
                        <p className="text-muted-foreground mt-2">View and manage call activities of your business.</p>
                    </div>
                    <Button
                        onClick={() => {
                            fetchConfig()
                            setIsConfigModalOpen(true)
                        }}
                        className="gap-2 bg-black dark:bg-gray-100 hover:bg-gray-800 dark:hover:bg-gray-200 text-white dark:text-gray-900"
                    >
                        <Settings2 className="w-4 h-4" />
                        Settings
                    </Button>
                </div>

                {/* Tabs */}
                <div className="flex space-x-1 bg-white dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700 w-fit">
                    {(["All", "Incoming", "Outgoing"] as const).map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${activeTab === tab
                                ? "bg-black dark:bg-gray-100 text-white dark:text-gray-900 shadow-sm"
                                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {/* Table Section */}
                <Card className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[100px]">Type</TableHead>
                                        <TableHead>From</TableHead>
                                        <TableHead>To</TableHead>
                                        <TableHead>Duration</TableHead>
                                        <TableHead>Call Status</TableHead>
                                        <TableHead>Created at</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredCallLogs.length === 0 && !isLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                                No call logs found.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredCallLogs.map((log) => (
                                            <TableRow key={log.id}>
                                                <TableCell className="font-medium">
                                                    <div className="flex items-center gap-2">
                                                        {log.state === "INCOMING" ? (
                                                            <PhoneIncoming className="w-4 h-4 text-blue-500" />
                                                        ) : (
                                                            <PhoneOutgoing className="w-4 h-4 text-green-500" />
                                                        )}
                                                        <span className="text-xs">{tidyLabel(log.state)}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-sm">{log.from_number || "N/A"}</TableCell>
                                                <TableCell className="text-sm">{log.to_number || "N/A"}</TableCell>
                                                <TableCell className="text-sm">{log.duration || "N/A"}</TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="secondary" data-tone={log.call_status.toLowerCase() === 'completed' ? 'mint' : 'amber'}
                                                        className="capitalize text-[11px]"
                                                    >
                                                        {tidyLabel(log.call_status)}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-sm">{formatTimestamp(log.created_at)}</TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="gap-2 h-8"
                                                            onClick={() => handleViewConversation(log)}
                                                            disabled={!log.conversation_json || log.conversation_json.length === 0}
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                            View
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="gap-2 h-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 border-red-100 dark:border-red-900/30"
                                                            onClick={() => {
                                                                setLogToDelete(log)
                                                                setIsDeleteConfirmOpen(true)
                                                            }}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                            Delete
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-6 mb-8 p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm animate-in fade-in duration-300">
                        <div className="text-sm font-medium text-muted-foreground">
                            Showing{" "}
                            <span className="font-semibold text-foreground">
                                {Math.min(totalCount, (currentPage - 1) * pageSize + 1)}
                            </span>{" "}
                            to{" "}
                            <span className="font-semibold text-foreground">
                                {Math.min(totalCount, currentPage * pageSize)}
                            </span>{" "}
                            of <span className="font-semibold text-foreground">{totalCount}</span> entries
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 px-3 rounded-xl font-semibold border-gray-200 dark:border-gray-700 transition-all duration-200 disabled:opacity-50 cursor-pointer"
                                disabled={currentPage === 1}
                                onClick={() => handlePageChange(currentPage - 1)}
                            >
                                Previous
                            </Button>
                            <div className="flex items-center gap-1">
                                {renderPageNumbers()}
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 px-3 rounded-xl font-semibold border-gray-200 dark:border-gray-700 transition-all duration-200 disabled:opacity-50 cursor-pointer"
                                disabled={currentPage === totalPages}
                                onClick={() => handlePageChange(currentPage + 1)}
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Conversation Modal */}
            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0">
                    <DialogHeader className="p-6 pb-4 border-b">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-primary/10 rounded-lg">
                                <User className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <DialogTitle className="text-xl">
                                    Call Conversation
                                </DialogTitle>
                                <DialogDescription className="mt-1">
                                    Reviewing call between {selectedCall?.from_number} and {selectedCall?.to_number}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    {selectedCall?.conversation_json && selectedCall.conversation_json.length > 0 ? (
                        <div className="flex-1 overflow-hidden flex flex-col">
                            <div className="grid grid-cols-2 gap-4 p-4 bg-muted/30 border-b text-sm">
                                <div className="flex items-center gap-2 text-muted-foreground font-medium">
                                    <Calendar className="w-4 h-4" />
                                    Date: {formatTimestamp(selectedCall.created_at)}
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground font-medium">
                                    <Clock className="w-4 h-4" />
                                    Duration: {selectedCall.duration || "N/A"}
                                </div>
                            </div>

                            <ScrollArea className="flex-1 p-6 overflow-y-auto">
                                <div className="space-y-6">
                                    {selectedCall.conversation_json.map((msg, idx) => (
                                        <div
                                            key={idx}
                                            className={`flex flex-col ${msg.role === 'assistant' ? 'items-start' : 'items-end'
                                                }`}
                                        >
                                            <div
                                                className={`max-w-[90%] rounded-2xl p-4 flex flex-col ${msg.role === 'assistant'
                                                    ? 'bg-muted text-foreground rounded-tl-none'
                                                    : 'bg-primary text-primary-foreground rounded-tr-none shadow-md'
                                                    }`}
                                            >
                                                <div className="flex items-center justify-between gap-4 mb-2">
                                                    <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                                                        {tidyLabel(msg.role)}
                                                    </span>
                                                </div>
                                                {/* Message Content with Scrollbar support */}
                                                <div className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                                                    <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                                                        {msg.content}
                                                    </p>
                                                </div>
                                                {msg.timestamp && (
                                                    <p className="text-[11px] opacity-50 mt-2 text-right">
                                                        {new Date(msg.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                            <div className="p-4 bg-muted rounded-full mb-4">
                                <FileText className="w-8 h-8 text-muted-foreground" />
                            </div>
                            <p className="text-muted-foreground font-medium">No conversation data available</p>
                            <p className="text-sm text-muted-foreground/60 mt-1">This call might have been too short or experienced an error.</p>
                        </div>
                    )}

                    <div className="p-4 border-t bg-gray-50/50 dark:bg-gray-900/50 flex justify-end">
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                            Close
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Configuration Modal */}
            <Dialog open={isConfigModalOpen} onOpenChange={setIsConfigModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Settings2 className="w-5 h-5" />
                            Call Data Retention
                        </DialogTitle>
                        <DialogDescription>
                            Configure automated cleanup for your call logs.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6 py-4">
                        <div className="space-y-2">
                            <Label>Delection Action</Label>
                            <Select
                                value={config.action}
                                onValueChange={(value) => setConfig({ ...config, action: value })}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select an action" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="CUSTOM_DELETE">Auto Delete Within 'x' Days</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {config.action === "CUSTOM_DELETE" && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                                <Label>Days Select</Label>
                                <Select
                                    value={config.delete_hours !== null ? String(Number(config.delete_hours) / 24) : undefined}
                                    onValueChange={(value) => setConfig({ ...config, delete_hours: parseInt(value) * 24 })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select days" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {DAY_OPTIONS.map(opt => (
                                            <SelectItem key={opt.value} value={String(opt.value)}>
                                                {opt.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setIsConfigModalOpen(false)}
                            disabled={isConfigLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleUpdateConfig}
                            disabled={isConfigLoading}
                            className="bg-black dark:bg-gray-100 text-white dark:text-gray-900"
                        >
                            {isConfigLoading ? "Saving..." : "Configure"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Modal */}
            <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-red-600">
                            <AlertCircle className="w-5 h-5" />
                            Confirm Deletion
                        </DialogTitle>
                        <DialogDescription className="py-2">
                            Are you sure you want to delete the call log from <span className="font-semibold text-foreground">{logToDelete?.from_number}</span>? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setIsDeleteConfirmOpen(false)
                                setLogToDelete(null)
                            }}
                            disabled={isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleDeleteCallLog}
                            disabled={isDeleting}
                        >
                            {isDeleting ? "Deleting..." : "Delete Call Log"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Error Alert Dialog */}
            <AlertDialog
                open={!!deleteError || !!configError}
                onOpenChange={() => {
                    setDeleteError(null)
                    setConfigError(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 text-red-600" />
                            Action Failed
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {deleteError || configError}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction onClick={() => {
                            setDeleteError(null)
                            setConfigError(null)
                        }}>
                            Ok
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}
