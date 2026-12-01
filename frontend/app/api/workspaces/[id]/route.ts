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

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/workspaces/${encodeURIComponent(id)}`,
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
          message: result.message || "Unable to fetch workspace",
        },
        { status: response.status },
      );
    }

    const workspace = result.data;

    if (
      !workspace ||
      typeof workspace._id !== "string" ||
      typeof workspace.name !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid workspace response from backend",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: workspace._id,
        name: workspace.name,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      },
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


export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid workspace ID" },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (
      typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Workspace name must be between 2 and 100 characters" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/workspaces/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: body.name.trim() }),
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || "Unable to update workspace",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Workspace updated successfully",
      data: {
        id: result.data._id,
        name: result.data.name,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to process workspace update" },
      { status: 503 },
    );
  }
}


export async function DELETE(
  request: NextRequest,
  { params }: RouteContext,
) {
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

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid workspace ID" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/workspaces/${encodeURIComponent(id)}`,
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
          message: result.message || "Unable to delete workspace",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message || "Workspace deleted successfully",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to process workspace deletion" },
      { status: 503 },
    );
  }
}
