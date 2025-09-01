"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { analyzeAndRecommendCardPayments, AnalyzeAndRecommendCardPaymentsOutput } from "@/ai/flows/analyze-and-recommend-card-payments";
import type { Card, Expense } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card as UICard, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/icons";
import {
  DollarSign,
  CreditCard,
  Plus,
  Trash2,
  Sparkles,
  ArrowRight,
  PiggyBank,
  Wallet,
  Landmark,
  ShoppingCart,
  Repeat,
  Car,
  LoaderCircle,
  Info
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const cardSchema = z.object({
  name: z.string().min(1, "El nombre es requerido."),
  limit: z.coerce.number().min(0, "El límite debe ser un número positivo."),
  dueDate: z.string().min(1, "La fecha de corte es requerida.").regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Formato debe ser MM/AA"),
  balance: z.coerce.number().min(0, "El saldo debe ser un número positivo."),
});

const expenseSchema = z.object({
  category: z.string().min(1, "La categoría es requerida."),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
});

const getCategoryIcon = (category: string) => {
  const lowerCategory = category.toLowerCase();
  if (lowerCategory.includes("suscrip")) return <Repeat className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("supermercado")) return <ShoppingCart className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("transporte")) return <Car className="h-4 w-4 text-muted-foreground" />;
  return <DollarSign className="h-4 w-4 text-muted-foreground" />;
};

export default function Dashboard() {
  const { toast } = useToast();
  const [income, setIncome] = useState(0);
  const [cards, setCards] = useState<Card[]>([
    { id: crypto.randomUUID(), name: "Banco General", limit: 5000, dueDate: "05/28", balance: 1250 },
    { id: crypto.randomUUID(), name: "Punto Pago", limit: 2000, dueDate: "15/28", balance: 300 },
    { id: crypto.randomUUID(), name: "Crédito", limit: 8000, dueDate: "25/28", balance: 4500 },
  ]);
  const [expenses, setExpenses] = useState<Expense[]>([
    { id: crypto.randomUUID(), category: "Suscripciones", amount: 50 },
    { id: crypto.randomUUID(), category: "Supermercado", amount: 400 },
    { id: crypto.randomUUID(), category: "Transporte", amount: 150 },
  ]);
  const [recommendations, setRecommendations] = useState<AnalyzeAndRecommendCardPaymentsOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const cardForm = useForm<z.infer<typeof cardSchema>>({
    resolver: zodResolver(cardSchema),
    defaultValues: { name: "", limit: 0, dueDate: "", balance: 0 },
  });

  const expenseForm = useForm<z.infer<typeof expenseSchema>>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { category: "", amount: 0 },
  });

  const onAddCard = (values: z.infer<typeof cardSchema>) => {
    setCards([...cards, { ...values, id: crypto.randomUUID() }]);
    cardForm.reset();
  };

  const onAddExpense = (values: z.infer<typeof expenseSchema>) => {
    setExpenses([...expenses, { ...values, id: crypto.randomUUID() }]);
    expenseForm.reset();
  };

  const handleAnalysis = async () => {
    if (income <= 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Por favor, ingresa un ingreso quincenal válido.",
      });
      return;
    }
    setIsLoading(true);
    setRecommendations(null);
    try {
      const result = await analyzeAndRecommendCardPayments({ income, cards, expenses });
      setRecommendations(result);
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Error en el Análisis",
        description: "No se pudo generar la recomendación. Inténtalo de nuevo.",
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  }

  return (
    <div className="container mx-auto p-4 md:p-8 bg-background font-body">
      <header className="flex items-center gap-4 mb-8">
        <Logo className="h-10 w-10"/>
        <div>
          <h1 className="text-3xl font-bold font-headline text-foreground">Mis Finanzas al Día</h1>
          <p className="text-muted-foreground">Tu planificador de gastos personal para tomar el control.</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <UICard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign /> Ingreso Quincenal</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  placeholder="Ej: 1500"
                  value={income > 0 ? income : ""}
                  onChange={(e) => setIncome(Number(e.target.value))}
                  className="text-lg"
                />
              </div>
            </CardContent>
          </UICard>

          <UICard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CreditCard /> Tarjetas de Crédito</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {cards.map((card) => (
                  <div key={card.id} className="flex items-center justify-between p-2 rounded-md border">
                    <div className="flex items-center gap-3">
                      <Landmark className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{card.name}</p>
                        <p className="text-sm text-muted-foreground">Saldo: {formatCurrency(card.balance)} / Límite: {formatCurrency(card.limit)}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setCards(cards.filter(c => c.id !== card.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Form {...cardForm}>
                <form onSubmit={cardForm.handleSubmit(onAddCard)} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2 items-start">
                  <FormField control={cardForm.control} name="name" render={({ field }) => ( <FormItem><FormControl><Input placeholder="Nombre" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField control={cardForm.control} name="limit" render={({ field }) => ( <FormItem><FormControl><Input type="number" placeholder="Límite" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField control={cardForm.control} name="dueDate" render={({ field }) => ( <FormItem><FormControl><Input placeholder="Corte MM/AA" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField control={cardForm.control} name="balance" render={({ field }) => ( <FormItem><FormControl><Input type="number" placeholder="Saldo" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <Button type="submit" className="w-full"><Plus className="mr-2 h-4 w-4" /> Añadir</Button>
                </form>
              </Form>
            </CardContent>
          </UICard>

          <UICard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Wallet /> Gastos Mensuales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="space-y-2">
                {expenses.map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between p-2 rounded-md border">
                    <div className="flex items-center gap-3">
                       {getCategoryIcon(expense.category)}
                      <div>
                        <p className="font-medium">{expense.category}</p>
                        <p className="text-sm text-muted-foreground">{formatCurrency(expense.amount)}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setExpenses(expenses.filter(e => e.id !== expense.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Form {...expenseForm}>
                <form onSubmit={expenseForm.handleSubmit(onAddExpense)} className="flex items-start gap-2">
                  <FormField control={expenseForm.control} name="category" render={({ field }) => ( <FormItem className="flex-grow"><FormControl><Input placeholder="Categoría" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField control={expenseForm.control} name="amount" render={({ field }) => ( <FormItem className="w-32"><FormControl><Input type="number" placeholder="Monto" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <Button type="submit"><Plus className="mr-2 h-4 w-4" /> Añadir</Button>
                </form>
              </Form>
            </CardContent>
          </UICard>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <Button onClick={handleAnalysis} disabled={isLoading} size="lg" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-lg shadow-lg">
            {isLoading ? <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> : <Sparkles className="mr-2 h-5 w-5" />}
            Generar Plan de Pagos
          </Button>
          <UICard>
            <CardHeader>
              <CardTitle>Recomendaciones de Pago</CardTitle>
              <CardDescription>Análisis IA para optimizar tus pagos.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading && (
                <div className="space-y-4">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              )}
              {recommendations?.recommendations.map((rec, index) => (
                <div key={index} className="flex items-center gap-4 p-3 rounded-lg border">
                    <div className="bg-primary/10 p-3 rounded-full">
                        <ArrowRight className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-lg">{rec.cardName}</span>
                            <span className="font-bold text-lg text-primary">{formatCurrency(rec.transferAmount)}</span>
                        </div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          {rec.reason}
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-5 w-5"><Info className="h-3 w-3"/></Button>
                            </PopoverTrigger>
                            <PopoverContent className="text-sm">{rec.reason}</PopoverContent>
                          </Popover>
                        </p>
                    </div>
                </div>
              ))}
              {recommendations && (
                <UICard className="bg-accent/20 border-accent">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-lg font-bold text-accent-foreground flex items-center gap-2"><PiggyBank /> Disponible</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-4xl font-bold text-accent-foreground">
                      {formatCurrency(recommendations.availableForSpending)}
                    </div>
                    <p className="text-xs text-accent-foreground/80 mt-1">
                      Para gastos personales o para enviar a tu cuenta de ahorros.
                    </p>
                  </CardContent>
                </UICard>
              )}
               {!isLoading && !recommendations && (
                <div className="text-center text-muted-foreground py-10">
                  <p>Haz clic en "Generar Plan" para ver tus recomendaciones personalizadas.</p>
                </div>
              )}
            </CardContent>
          </UICard>
        </div>
      </div>
    </div>
  );
}
