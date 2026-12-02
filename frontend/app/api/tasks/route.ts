import { NextRequest, NextResponse } from "next/server";

const backendUrl = process.env.BACKEND_API_URL;

const statusToBackend: Record<string, string> = {
  todo: "Todo",
  "in-progress": "In-progress",
  review: "Review",
  done: "Done",
};

const priorityToBackend: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

function normalizeTask(task: any) {
  const projectId =
    typeof task.project === "string"
      ? task.project
      : task.project?._id;

  const statusMap: Record<string, string> = {
    Todo: "todo",
    "In-progress": "in-progress",
    Review: "review",
    Done: "done",
  };

  const priorityMap: Record<string, string> = {
    Low: "low",
    Medium: "medium",
    High: "high",
    Urgent: "urgent",
  };

  const dueDate = task.dueDate
    ? new Date(task.dueDate)
    : null;

  return {
    id: task._id,
    title: task.title,
    description: task.description ?? "",
    projectId,
    project:
      typeof task.project === "object"
        ? task.project?.name ?? ""
        : "",
    status: statusMap[task.status] ?? task.status,
    priority: priorityMap[task.priority] ?? task.priority,
    dueDate: dueDate
      ? dueDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : "",
    dueDateISO: dueDate?.toISOString() ?? "",
    assignee: {
      id: task.owner ?? "",
      name: "You",
      initials: "YO",
      color: "bg-indigo-500",
    },
  };
}

function getBackendError(result: any) {
  return (
    result?.message ??
    result?.error ??
    "Request to backend failed."
  );
}

// GET /api/tasks?projectId=<MongoDB ObjectId>
export async function GET(request: NextRequest) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured." },
        { status: 500 },
      );
    }

    const projectId = request.nextUrl.searchParams.get("projectId");

    if (!projectId || !/^[a-fA-F0-9]{24}$/.test(projectId)) {
      return NextResponse.json(
        { success: false, message: "Valid projectId is required." },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/tasks?projectId=${encodeURIComponent(projectId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: getBackendError(result),
        },
        { status: response.status },
      );
    }

    if (!Array.isArray(result.data)) {
      return NextResponse.json(
        {
          success: false,
          message: "Unexpected tasks response from backend.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data.map(normalizeTask),
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Could not connect to backend." },
      { status: 503 },
    );
  }
}

// POST /api/tasks
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");

    if (origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured." },
        { status: 500 },
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const projectId =
      typeof body.projectId === "string" ? body.projectId : "";

    if (title.length < 2 || title.length > 150) {
      return NextResponse.json(
        {
          success: false,
          message: "Title must be between 2 and 150 characters.",
        },
        { status: 400 },
      );
    }

    if (!/^[a-fA-F0-9]{24}$/.test(projectId)) {
      return NextResponse.json(
        { success: false, message: "Valid projectId is required." },
        { status: 400 },
      );
    }

    const status = statusToBackend[body.status ?? "todo"];
    const priority = priorityToBackend[body.priority ?? "medium"];

    if (!status || !priority) {
      return NextResponse.json(
        { success: false, message: "Invalid task status or priority." },
        { status: 400 },
      );
    }

    const description =
      typeof body.description === "string" ? body.description : "";

    if (description.length > 2000) {
      return NextResponse.json(
        { success: false, message: "Description is too long." },
        { status: 400 },
      );
    }

    let dueDate: string | null = null;

    if (body.dueDate) {
      const parsedDate = new Date(body.dueDate);

      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { success: false, message: "Invalid due date." },
          { status: 400 },
        );
      }

      dueDate = parsedDate.toISOString();
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/tasks`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          title,
          description,
          projectId,
          status,
          priority,
          dueDate,
        }),
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: getBackendError(result),
          ...(Array.isArray(result.errors) ? { errors: result.errors } : {}),
        },
        { status: response.status },
      );
    }

    if (!result.data) {
      return NextResponse.json(
        {
          success: false,
          message: "Unexpected task response from backend.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: normalizeTask(result.data),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Could not process task request." },
      { status: 400 },
    );
  }
}
