import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function toEmailPrefix(companyName: string) {
  const firstWord = companyName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)[0];
  return firstWord || "company";
}

function toTempPassword(prefix: string) {
  const cap = prefix.charAt(0).toUpperCase() + prefix.slice(1);
  return `${cap}@2026!`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { companyId?: string };
    const companyId = body.companyId?.trim();

    if (!companyId) {
      return NextResponse.json({ error: "Missing companyId." }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();

    const { data: company, error: companyErr } = await admin
      .from("company")
      .select("*")
      .eq("company_id", companyId)
      .maybeSingle();

    if (companyErr || !company) {
      return NextResponse.json(
        { error: companyErr?.message || "Company not found." },
        { status: 404 }
      );
    }

    const prefix = toEmailPrefix(company.company_name);
    let hrEmail = `${prefix}hr@skillbridge.my`;
    const tempPassword = toTempPassword(prefix);

    // Avoid collision if an HR email with that prefix already exists
    const { data: existingUser } = await admin
      .from("users")
      .select("user_id")
      .eq("email", hrEmail)
      .maybeSingle();

    if (existingUser) {
      hrEmail = `${prefix}${Math.floor(10 + Math.random() * 89)}hr@skillbridge.my`;
    }

    const { data: authCreated, error: authErr } = await admin.auth.admin.createUser({
      email: hrEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        role: "employer",
        full_name: company.contact_name || `${company.company_name} HR`,
      },
    });

    if (authErr || !authCreated.user) {
      return NextResponse.json(
        { error: authErr?.message || "Failed to create HR auth account." },
        { status: 500 }
      );
    }

    // Locate or create public.users row (trigger may have auto-created it)
    let { data: dbUser } = await admin
      .from("users")
      .select("user_id")
      .eq("email", hrEmail)
      .maybeSingle();

    if (!dbUser) {
      const { data: insertedUser, error: insertUserErr } = await admin
        .from("users")
        .insert({
          email: hrEmail,
          role: "hr",
          account_status: "active",
        })
        .select("user_id")
        .single();

      if (insertUserErr) {
        return NextResponse.json({ error: insertUserErr.message }, { status: 500 });
      }
      dbUser = insertedUser;
    } else {
      await admin
        .from("users")
        .update({ role: "hr", account_status: "active" })
        .eq("user_id", dbUser.user_id);
    }

    const staffCode = `${prefix.slice(0, 3).toUpperCase()}-HR-001`;

    // Upsert profile linked to company_id with is_company_admin = true
    const { data: existingProfile } = await admin
      .from("profile")
      .select("profile_id")
      .eq("user_id", dbUser.user_id)
      .maybeSingle();

    if (existingProfile) {
      await admin
        .from("profile")
        .update({
          full_name: company.contact_name || `${company.company_name} HR`,
          company_name: company.company_name,
          company_id: company.company_id,
          staff_no: staffCode,
          job_title: "Company HR Administrator",
        })
        .eq("user_id", dbUser.user_id);
    } else {
      await admin.from("profile").insert({
        user_id: dbUser.user_id,
        full_name: company.contact_name || `${company.company_name} HR`,
        company_name: company.company_name,
        company_id: company.company_id,
        staff_no: staffCode,
        job_title: "Company HR Administrator",
      });
    }

    const { data: updatedCompany, error: updateCompErr } = await admin
      .from("company")
      .update({
        verification_status: "approved",
        hr_email: hrEmail,
      })
      .eq("company_id", company.company_id)
      .select("*")
      .single();

    if (updateCompErr) {
      return NextResponse.json({ error: updateCompErr.message }, { status: 500 });
    }

    return NextResponse.json({
      company: updatedCompany,
      hr_email: hrEmail,
      temp_password: tempPassword,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected server error." },
      { status: 500 }
    );
  }
}
