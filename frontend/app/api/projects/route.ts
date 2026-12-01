import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const backendUrl = process.env.BACKEND_API_URL;

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured" },
        { status: 500 },
      );
    }

    const workspaceId = request.nextUrl.searchParams.get("workspaceId");

    if (!workspaceId) {
      return NextResponse.json(
        { success: false, message: "Workspace ID is required" },
        { status: 400 },
      );
    }

    const url = new URL(
      `${backendUrl.replace(/\/+$/, "")}/api/projects`,
    );

    url.searchParams.set("workspaceId", workspaceId);

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to fetch projects",
        },
        { status: response.status },
      );
    }

    if (!Array.isArray(result.data)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid projects response from backend",
        },
        { status: 502 },
      );
    }

    const projects = result.data.map(
      (project: {
        _id: string;
        name: string;
        description: string;
        status: string;
        workspace: string;
        createdAt: string;
        updatedAt: string;
      }) => ({
        id: project._id,
        name: project.name,
        description: project.description,
        status: project.status,
        workspaceId: project.workspace,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      }),
    );

    return NextResponse.json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to connect to the backend",
      },
      { status: 503 },
    );
  }
}

// POST: Create a project in a workspace
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");

    if (origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin" },
        { status: 403 },
      );
    }

    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const backendUrl = process.env.BACKEND_API_URL;

    if (!backendUrl) {
      return NextResponse.json(
        { success: false, message: "Backend URL is not configured" },
        { status: 500 },
      );
    }

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.name !== "string" ||
      typeof body.description !== "string" ||
      typeof body.workspaceId !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid project request body" },
        { status: 400 },
      );
    }

    const name = body.name.trim();
    const description = body.description.trim();
    const workspaceId = body.workspaceId.trim();

    if (name.length < 1 || name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Project name must be between 1 and 100 characters",
        },
        { status: 400 },
      );
    }

    if (description.length < 1 || description.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Project description must be between 1 and 2000 characters",
        },
        { status: 400 },
      );
    }

    if (!/^[0-9a-fA-F]{24}$/.test(workspaceId)) {
      return NextResponse.json(
        { success: false, message: "Invalid workspace ID" },
        { status: 400 },
      );
    }

    const allowedStatuses = ["Planning", "In-progress", "Completed"];

    if (
      body.status !== undefined &&
      !allowedStatuses.includes(body.status)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid project status" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/projects`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          description,
          workspaceId,
          ...(body.status ? { status: body.status } : {}),
        }),
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to create project",
        },
        { status: response.status },
      );
    }

    const project = result.data;

    return NextResponse.json(
      {
        success: true,
        message: result.message || "Project created successfully",
        data: {
          id: project._id,
          name: project.name,
          description: project.description,
          status: project.status,
          workspaceId: project.workspace,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to process project request",
      },
      { status: 400 },
    );
  }
}
