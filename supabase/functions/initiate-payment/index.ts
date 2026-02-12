import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

// Lipia Online API Configuration
const LIPIA_API_KEY = "87bc660efb84b54befe865ce1031ce0e60d7c644";
const LIPIA_BASE_URL = "https://lipia-api.kreativelabske.com/api/v2";

// CORS headers
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Format phone number to 254XXXXXXXXX
function formatPhoneNumber(phone: string): string {
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, "");

    // Handle different formats
    if (cleaned.startsWith("254")) {
        return cleaned;
    } else if (cleaned.startsWith("0")) {
        return "254" + cleaned.substring(1);
    } else if (cleaned.startsWith("+254")) {
        return cleaned.substring(1);
    } else if (cleaned.length === 9) {
        // Assume it's missing the leading 0
        return "254" + cleaned;
    }

    return cleaned;
}

serve(async (req) => {
    // Handle CORS preflight requests
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        // Parse request body
        const { admissionNumber, faculty, email, phone_number, amount = 10 } = await req.json();

        // Validate required fields
        if (!admissionNumber || !faculty || !email || !phone_number) {
            return new Response(
                JSON.stringify({
                    success: false,
                    error: "Missing required fields: admissionNumber, faculty, email, phone_number",
                }),
                {
                    status: 400,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Format phone number
        const formattedPhone = formatPhoneNumber(phone_number);

        // Initialize Supabase client
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Insert pending registration record
        const { data: registration, error: dbError } = await supabase
            .from("registrations")
            .insert({
                admission_number: admissionNumber,
                faculty,
                email,
                phone: formattedPhone,
                amount,
                status: "pending",
            })
            .select()
            .single();

        if (dbError) {
            console.error("Database error:", dbError);
            return new Response(
                JSON.stringify({
                    success: false,
                    error: "Failed to create registration record",
                    details: dbError.message,
                }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Get the callback URL for this function
        const callbackUrl = `${supabaseUrl}/functions/v1/payment-callback`;

        // Prepare Lipia API request
        const lipiaPayload = {
            phone_number: formattedPhone,
            amount: Number(amount),
            external_reference: registration.id,
            callback_url: callbackUrl,
            metadata: {
                admission_number: admissionNumber,
                faculty,
                email,
                registration_id: registration.id,
            },
        };

        // Call Lipia Online API
        const lipiaResponse = await fetch(`${LIPIA_BASE_URL}/payments/stk-push`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${LIPIA_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(lipiaPayload),
        });

        const lipiaResult = await lipiaResponse.json();

        if (!lipiaResult.success) {
            // Update registration status to failed
            await supabase
                .from("registrations")
                .update({ status: "failed" })
                .eq("id", registration.id);

            return new Response(
                JSON.stringify({
                    success: false,
                    error: "Failed to initiate payment",
                    message: lipiaResult.customerMessage || lipiaResult.message,
                }),
                {
                    status: 400,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Update registration record with transaction reference
        const { error: updateError } = await supabase
            .from("registrations")
            .update({
                transaction_ref: lipiaResult.data.TransactionReference,
            })
            .eq("id", registration.id);

        if (updateError) {
            console.error("Failed to update transaction reference:", updateError);
        }

        // Return success response
        return new Response(
            JSON.stringify({
                success: true,
                message: "Payment initiated successfully. Please check your phone to complete the payment.",
                data: {
                    registration_id: registration.id,
                    transaction_reference: lipiaResult.data.TransactionReference,
                    amount,
                    phone: formattedPhone,
                },
            }),
            {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (error) {
        console.error("Error in initiate-payment:", error);
        return new Response(
            JSON.stringify({
                success: false,
                error: "Internal server error",
                details: error.message,
            }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
