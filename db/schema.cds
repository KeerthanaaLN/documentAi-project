namespace documentai;

using { managed } from '@sap/cds/common';

entity Invoices : managed {

    key ID             : UUID;

    orderNo            : String(50);
    invoiceDate        : Date;
    paymentMethod      : String(50);
    totalAmount        : Decimal(15,2);

    originalFileName   : String(255);

    status             : String(30);

    items              : Composition of many InvoiceItems
                         on items.invoice = $self;
}

entity InvoiceItems : managed {

    key ID             : UUID;

    invoice            : Association to Invoices;

    item               : String(255);
    quantity           : Integer;
    price              : Decimal(15,2);
    amount             : Decimal(15,2);
}