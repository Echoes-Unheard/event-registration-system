import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

// CORS headers
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
    // Handle CORS preflight requests
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        // Parse the callback payload from Lipia
        const callbackData = await req.json();

        console.log("Received callback from Lipia:", JSON.stringify(callbackData));

        // Extract response data
        const { response, status } = callbackData;

        if (!response) {
            console.error("Invalid callback format: missing response object");
            return new Response("ok", {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "text/plain" },
            });
        }

        // Extract key fields from the callback
        const {
            ExternalReference,
            MpesaReceiptNumber,
            ResultCode,
            ResultDesc,
            Status,
            Amount,
            Phone,
        } = response;

        // Initialize Supabase client
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Determine payment status
        let paymentStatus: "success" | "failed";

        if (status === true || Status === "Success" || ResultCode === 0) {
            paymentStatus = "success";
        } else {
            paymentStatus = "failed";
        }

        // Update the registration record
        const updateData: any = {
            status: paymentStatus,
            updated_at: new Date().toISOString(),
        };

        // Add receipt number if payment was successful
        if (paymentStatus === "success" && MpesaReceiptNumber) {
            updateData.mpesa_receipt = MpesaReceiptNumber;
        }

        // Find and update the registration by external reference (registration ID)
        const { data: updatedRegistration, error: updateError } = await supabase
            .from("registrations")
            .update(updateData)
            .eq("id", ExternalReference)
            .select()
            .single();

        if (updateError) {
            // If external reference doesn't work, try finding by transaction reference
            console.log("Trying to find by transaction reference...");

            const { data: registrationByTxRef, error: txRefError } = await supabase
                .from("registrations")
                .select("*")
                .eq("transaction_ref", response.MerchantRequestID || response.CheckoutRequestID)
                .single();

            if (!txRefError && registrationByTxRef) {
                const { error: retryUpdateError } = await supabase
                    .from("registrations")
                    .update(updateData)
                    .eq("id", registrationByTxRef.id);

                if (retryUpdateError) {
                    console.error("Failed to update registration:", retryUpdateError);
                } else {
                    console.log(`Registration ${registrationByTxRef.id} updated successfully via transaction reference`);
                }
            } else {
                console.error("Failed to find registration:", updateError);
            }
        } else {
            console.log(`Registration ${updatedRegistration.id} updated to ${paymentStatus}`);
        }

        // Log the callback for debugging
        await supabase.from("payment_callbacks").insert({
            callback_data: callbackData,
            registration_id: ExternalReference,
            status: paymentStatus,
            mpesa_receipt: MpesaReceiptNumber || null,
            result_code: ResultCode,
            result_desc: ResultDesc,
        }).catch((err) => {
            // Ignore if table doesn't exist - it's optional logging
            console.log("Optional callback logging skipped:", err.message);
        });

        // Return "ok" as required by Lipia
        return new Response("ok", {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "text/plain" },
        });
    } catch (error) {
        console.error("Error in payment-callback:", error);

        // Always return "ok" to Lipia even if there's an error
        // to prevent retries for unrecoverable errors
        return new Response("ok", {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "text/plain" },
        });
    }
});
