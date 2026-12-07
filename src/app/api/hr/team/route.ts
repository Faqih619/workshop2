import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      companyId?: string;
      fullName?: string;
      email?: string;
      staffNo?: string;
      jobTitle?: string;
    };

    const companyId = body.companyId?.trim();
    const fullName = body.fullName?.trim();
    const email = body.email?.trim().toLowerCase();
    const staffNo = body.staffNo?.trim().toUpperCase();
    const jobTitle = body.jobTitle?.trim() || "Recruiter";

    if (!companyId || !fullName || !email || !staffNo) {
      return NextResponse.json(
        { error: "companyId, fullName, email, and staffNo are required." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    const { data: company, error: companyErr } = await admin
      .from("company")
      .select("company_id, company_name, verification_status")
      .eq("company_id", companyId)
      .maybeSingle();

    if (companyErr || !company) {
      return NextResponse.json(
        { error: companyErr?.message || "Company not found." },
        { status: 404 }
      );
    }

    const tempPassword = `Staff@${Math.floor(1000 + Math.random() * 9000)}!`;

    const { data: authCreated, error: authErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        role: "employer",
        full_name: fullName,
      },
    });

    if (authErr || !authCreated.user) {
      return NextResponse.json(
        { error: authErr?.message || "Failed to create recruiter auth account." },
        { status: 500 }
      );
    }

    let { data: dbUser } = await admin
      .from("users")
      .select("user_id, email, role, account_status, created_at")
      .eq("email", email)
      .maybeSingle();

    if (!dbUser) {
      const { data: insertedUser, error: insertErr } = await admin
        .from("users")
        .insert({
          email,
          role: "employer",
          account_status: "active",
        })
        .select("user_id, email, role, account_status, created_at")
        .single();

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
      dbUser = insertedUser;
    } else {
      await admin
        .from("users")
        .update({ role: "employer", account_status: "active" })
        .eq("user_id", dbUser.user_id);
      dbUser.role = "employer";
      dbUser.account_status = "active";
    }

    const { data: existingProfile } = await admin
      .from("profile")
      .select("profile_id")
      .eq("user_id", dbUser.user_id)
      .maybeSingle();

    if (existingProfile) {
      await admin
        .from("profile")
        .update({
          full_name: fullName,
          company_name: company.company_name,
          company_id: company.company_id,
          staff_no: staffNo,
          job_title: jobTitle,
        })
        .eq("user_id", dbUser.user_id);
    } else {
      await admin.from("profile").insert({
        user_id: dbUser.user_id,
        full_name: fullName,
        company_name: company.company_name,
        company_id: company.company_id,
        staff_no: staffNo,
        job_title: jobTitle,
      });
    }

    return NextResponse.json({
      member: {
        user_id: dbUser.user_id,
        email: dbUser.email,
        role: dbUser.role,
        account_status: dbUser.account_status,
        created_at: dbUser.created_at,
        full_name: fullName,
        staff_no: staffNo,
        job_title: jobTitle,
      },
      temp_password: tempPassword,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected server error." },
      { status: 500 }
    );
  }
}
