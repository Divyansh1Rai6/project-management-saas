import { NextRequest, NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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


export async function GET(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured." },
        { status: 500 },
      );
    }

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid task ID." },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/tasks/${encodeURIComponent(id)}`,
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
          message: result.message || "Unable to fetch task.",
        },
        { status: response.status },
      );
    }

    const task = result.data;

    if (!task || typeof task._id !== "string") {
      return NextResponse.json(
        { success: false, message: "Invalid task response." },
        { status: 502 },
      );
    }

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

    return NextResponse.json({
      success: true,
      data: {
        id: task._id,
        title: task.title,
        description: task.description ?? "",
        projectId:
          typeof task.project === "string"
            ? task.project
            : task.project?._id ?? task.project?.toString?.(),
        status: statusMap[task.status] ?? task.status,
        priority: priorityMap[task.priority] ?? task.priority,
        dueDate: dueDate
          ? dueDate.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })
          : "",
        dueDateISO: dueDate
          ? dueDate.toISOString().slice(0, 10)
          : "",
        assignee: {
          id: task.owner ?? "",
          name: "You",
          initials: "YO",
          color: "bg-indigo-500",
        },
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to connect to backend." },
      { status: 503 },
    );
  }
}


export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    if (request.headers.get("origin") !== request.nextUrl.origin) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured." },
        { status: 500 },
      );
    }

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid task ID." },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    const update: Record<string, string | null> = {};

    if (body.status !== undefined) {
      const status = statusToBackend[body.status];

      if (!status) {
        return NextResponse.json(
          { success: false, message: "Invalid task status." },
          { status: 400 },
        );
      }

      update.status = status;
    }

    if (body.priority !== undefined) {
      const priority = priorityToBackend[body.priority];

      if (!priority) {
        return NextResponse.json(
          { success: false, message: "Invalid task priority." },
          { status: 400 },
        );
      }

      update.priority = priority;
    }

    if (body.title !== undefined) {
      if (
        typeof body.title !== "string" ||
        body.title.trim().length < 2 ||
        body.title.trim().length > 150
      ) {
        return NextResponse.json(
          { success: false, message: "Title must be between 2 and 150 characters." },
          { status: 400 },
        );
      }

      update.title = body.title.trim();
    }

    if (body.description !== undefined) {
      if (
        typeof body.description !== "string" ||
        body.description.length > 2000
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid task description." },
          { status: 400 },
        );
      }

      update.description = body.description;
    }

    if (body.dueDate !== undefined) {
      if (body.dueDate === null || body.dueDate === "") {
        update.dueDate = null;
      } else {
        const parsedDate = new Date(body.dueDate);

        if (Number.isNaN(parsedDate.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid due date." },
            { status: 400 },
          );
        }

        update.dueDate = parsedDate.toISOString();
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json(
        { success: false, message: "No valid fields to update." },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/tasks/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(update),
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to update task.",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Task updated successfully.",
      data: result.data,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Unable to connect to backend." },
      { status: 503 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    if (request.headers.get("origin") !== request.nextUrl.origin) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 },
      );
    }

    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured." },
        { status: 500 },
      );
    }

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid task ID." },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/tasks/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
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
          message: result.message || "Unable to delete task.",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Task deleted successfully.",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to connect to backend." },
      { status: 503 },
    );
  }
}
