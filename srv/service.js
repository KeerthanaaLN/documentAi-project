const cds = require('@sap/cds')
const axios = require('axios')
const fs = require('fs')
const FormData = require('form-data')

require('dotenv').config()

module.exports = cds.service.impl(async function () {

    const { Invoices, InvoiceItems } = this.entities

    // =====================================================
    // EXTRACT INVOICE ACTION
    // =====================================================

    this.on('extractInvoice', async (req) => {

        try {

            const { fileName } = req.data

            // =================================================
            // STEP 1 - GET ACCESS TOKEN
            // =================================================

            const tokenResponse = await axios.post(
                `${process.env.DOC_AI_URL}/oauth/token`,
                'grant_type=client_credentials',
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    },
                    auth: {
                        username: process.env.DOC_AI_CLIENT_ID,
                        password: process.env.DOC_AI_CLIENT_SECRET
                    }
                }
            )

            const accessToken = tokenResponse.data.access_token

            // =================================================
            // STEP 2 - CREATE FORM DATA
            // =================================================

            const formData = new FormData()

            formData.append(
                'file',
                fs.createReadStream(`./uploads/${fileName}`)
            )

            formData.append(
                'options',
                JSON.stringify({
                    schemaName: process.env.DOC_AI_SCHEMA,
                    clientId: process.env.DOC_AI_CLIENT_ID,
                    documentType: 'invoice'
                })
            )

            // =================================================
            // STEP 3 - CALL DOCUMENT AI
            // =================================================

            const extractionResponse = await axios.post(
                `${process.env.DOC_AI_URL}/document-information-extraction/v1/document/jobs`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        ...formData.getHeaders()
                    }
                }
            )

            const result = extractionResponse.data

            console.log('DOCUMENT AI RESPONSE')
            console.log(JSON.stringify(result, null, 2))

            // =================================================
            // STEP 4 - EXTRACT HEADER FIELDS
            // =================================================

            const headerFields = result.extraction?.headerFields || []

            let orderNo = ''
            let invoiceDate = null
            let paymentMethod = ''
            let totalAmount = 0

            headerFields.forEach(field => {

                const label = field.name
                const value = field.value

                if (label === 'Order No.') {
                    orderNo = value
                }

                if (label === 'Invoice Date') {
                    invoiceDate = value
                }

                if (label === 'Payment Method') {
                    paymentMethod = value
                }

                if (label === 'Total') {
                    totalAmount = value
                }

            })

            // =================================================
            // STEP 5 - INSERT INVOICE
            // =================================================

            const insertedInvoice = await INSERT.into(Invoices).entries({

                orderNo,
                invoiceDate,
                paymentMethod,
                totalAmount,
                originalFileName: fileName,
                status: 'EXTRACTED'

            })

            const invoiceID = insertedInvoice.ID

            // =================================================
            // STEP 6 - INSERT LINE ITEMS
            // =================================================

            const lineItems = result.extraction?.lineItems || []

            for (const row of lineItems) {

                await INSERT.into(InvoiceItems).entries({

                    invoice_ID: invoiceID,

                    item: row.item || '',
                    quantity: row.quantity || 0,
                    price: row.price || 0,
                    amount: row.amount || 0

                })

            }

            // =================================================
            // STEP 7 - RETURN RESPONSE
            // =================================================

            return JSON.stringify({
                message: 'Invoice Extracted Successfully',
                invoiceID
            })

        } catch (error) {

            console.error(error.response?.data || error.message)

            return JSON.stringify({
                error: error.response?.data || error.message
            })

        }

    })

})