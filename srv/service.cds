using { documentai as db } from '../db/schema';

service DocumentService {

    entity Invoices     as projection on db.Invoices;
    entity InvoiceItems as projection on db.InvoiceItems;

    action extractInvoice(
        fileName : String
    ) returns String;

}