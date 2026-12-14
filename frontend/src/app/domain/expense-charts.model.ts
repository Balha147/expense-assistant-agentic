export interface MonthlyTotalsResponse {
    data: {
        year: number;
        months: { month: number; total: number | null }[];
    };
}

export interface PaymentMethodsResponse {
    data: {
        month: string;
        total: number;
        methods: { method: string; total: number; count: number }[];
    };
}