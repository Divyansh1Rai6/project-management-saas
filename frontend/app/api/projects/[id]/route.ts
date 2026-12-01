import { NextRequest, NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID" },
        { status: 400 },
      );
    }

    const response = await fetch(
      backendUrl.replace(/\/+$/, "") + "/api/projects/" + encodeURIComponent(id),
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + accessToken,
        },
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to fetch project",
        },
        { status: response.status },
      );
    }

    const project = result.data;

    if (!project || typeof project._id !== "string") {
      return NextResponse.json(
        { success: false, message: "Invalid project response from backend" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: project._id,
        name: project.name,
        description: project.description,
        status: project.status,
        workspaceId: project.workspace,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to connect to the backend" },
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

    const { id } = await params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID" },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.name !== "string" ||
      typeof body.description !== "string" ||
      typeof body.status !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid project update body" },
        { status: 400 },
      );
    }

    const name = body.name.trim();
    const description = body.description.trim();
    const allowedStatuses = ["Planning", "In-progress", "Completed"];

    if (name.length < 1 || name.length > 100) {
      return NextResponse.json(
        { success: false, message: "Project name must be between 1 and 100 characters" },
        { status: 400 },
      );
    }

    if (description.length < 1 || description.length > 2000) {
      return NextResponse.json(
        { success: false, message: "Description must be between 1 and 2000 characters" },
        { status: 400 },
      );
    }

    if (!allowedStatuses.includes(body.status)) {
      return NextResponse.json(
        { success: false, message: "Invalid project status" },
        { status: 400 },
      );
    }

    const response = await fetch(
      backendUrl.replace(/\/+$/, "") + "/api/projects/" + encodeURIComponent(id),
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, description, status: body.status }),
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to update project",
        },
        { status: response.status },
      );
    }

    const project = result.data;

    if (!project || typeof project._id !== "string") {
      return NextResponse.json(
        { success: false, message: "Invalid project response from backend" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Project updated successfully",
      data: {
        id: project._id,
        name: project.name,
        description: project.description,
        status: project.status,
      },
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body" },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Unable to connect to the backend" },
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

    const { id } = await params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID" },
        { status: 400 },
      );
    }

    const response = await fetch(
      backendUrl.replace(/\/+$/, "") + "/api/projects/" + encodeURIComponent(id),
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + accessToken,
        },
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to delete project",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Project deleted successfully",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to connect to the backend" },
      { status: 503 },
    );
  }
}
