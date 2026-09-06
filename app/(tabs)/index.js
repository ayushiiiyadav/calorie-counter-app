import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const COLORS = {
  bg: "#F6F5F1",
  card: "#FFFFFF",
  ink: "#23241F",
  muted: "#767468",
  line: "#E6E4DC",
  accent: "#4C6B4F",
  accentLight: "#E4EBE1",
  warn: "#B4552D",
  warnLight: "#F7E6DD",
};

const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const STORAGE_KEY = "calorie_counter_entries_v1";
const GOAL_KEY = "calorie_counter_goal_v1";

const ACTIVITY_LEVELS = [
  { key: "sedentary", label: "Sedentary", factor: 1.2 },
  { key: "light", label: "Light", factor: 1.375 },
  { key: "moderate", label: "Moderate", factor: 1.55 },
  { key: "active", label: "Active", factor: 1.725 },
];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

const FOOD_DB = [
  { match: "banana", cal: 105 },
  { match: "apple", cal: 95 },
  { match: "orange", cal: 62 },
  { match: "mango", cal: 150 },
  { match: "grapes", cal: 62 },
  { match: "boiled egg", cal: 78 },
  { match: "egg", cal: 78 },
  { match: "omelette", cal: 154 },
  { match: "oats", cal: 150 },
  { match: "oatmeal", cal: 150 },
  { match: "poha", cal: 250 },
  { match: "idli", cal: 39 },
  { match: "dosa", cal: 168 },
  { match: "paratha", cal: 260 },
  { match: "roti", cal: 120 },
  { match: "chapati", cal: 120 },
  { match: "naan", cal: 260 },
  { match: "white rice", cal: 205 },
  { match: "brown rice", cal: 216 },
  { match: "rice", cal: 205 },
  { match: "dal", cal: 120 },
  { match: "dal makhani", cal: 280 },
  { match: "paneer", cal: 265 },
  { match: "paneer tikka", cal: 300 },
  { match: "chole", cal: 270 },
  { match: "rajma", cal: 240 },
  { match: "biryani", cal: 350 },
  { match: "samosa", cal: 260 },
  { match: "pakora", cal: 150 },
  { match: "curd", cal: 98 },
  { match: "yogurt", cal: 98 },
  { match: "milk", cal: 103 },
  { match: "tea", cal: 30 },
  { match: "coffee", cal: 40 },
  { match: "bread", cal: 79 },
  { match: "toast", cal: 79 },
  { match: "butter toast", cal: 150 },
  { match: "sandwich", cal: 250 },
  { match: "burger", cal: 350 },
  { match: "pizza slice", cal: 285 },
  { match: "pizza", cal: 285 },
  { match: "french fries", cal: 365 },
  { match: "fries", cal: 365 },
  { match: "chicken breast", cal: 165 },
  { match: "grilled chicken", cal: 165 },
  { match: "chicken curry", cal: 240 },
  { match: "fish curry", cal: 200 },
  { match: "salad", cal: 120 },
  { match: "soup", cal: 100 },
  { match: "noodles", cal: 220 },
  { match: "pasta", cal: 220 },
  { match: "maggi", cal: 205 },
  { match: "chocolate", cal: 150 },
  { match: "ice cream", cal: 210 },
  { match: "cookie", cal: 78 },
  { match: "biscuit", cal: 50 },
  { match: "chips", cal: 160 },
  { match: "peanuts", cal: 170 },
  { match: "almonds", cal: 164 },
  { match: "juice", cal: 110 },
  { match: "coconut water", cal: 45 },
  { match: "soda", cal: 150 },
  { match: "cola", cal: 150 },
];

function lookupCalories(name) {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  const matches = FOOD_DB.filter((f) => n.includes(f.match));
  if (matches.length === 0) return null;
  matches.sort((a, b) => b.match.length - a.match.length);
  return matches[0].cal;
}

function getDietSuggestion(total, goal) {
  if (total === 0) {
    return {
      label: "No entries yet",
      text: "Log your meals through the day to get a suggestion tailored to your intake.",
    };
  }
  const pct = goal > 0 ? total / goal : 0;
  if (pct < 0.5) {
    return {
      label: "Well under your goal",
      text: "You're well below your daily goal. Make sure you're not skipping meals -- add a protein-rich snack like nuts, curd, or eggs.",
    };
  }
  if (pct < 0.9) {
    return {
      label: "On track",
      text: "You're tracking well toward your goal. Keep meals balanced with protein, whole grains, and vegetables through the rest of the day.",
    };
  }
  if (pct <= 1.1) {
    return {
      label: "Right at your goal",
      text: "You're close to your daily target. A light, high-fiber dinner (salad, dal, soup) will help you finish the day on track.",
    };
  }
  return {
    label: "Over your goal",
    text: "You've gone over your daily goal. Consider a lighter, low-calorie dinner, extra water, and a short walk. Try not to skip your next meal entirely -- consistency matters more than one high day.",
  };
}

// Mifflin-St Jeor equation for estimated daily calorie needs (BMR x activity factor).
// This is a widely used estimate, not a medical prescription.
function calculateRecommendedGoal({
  age,
  weightKg,
  heightCm,
  gender,
  activityFactor,
}) {
  const a = parseFloat(age);
  const w = parseFloat(weightKg);
  const h = parseFloat(heightCm);
  if (!a || !w || !h || a <= 0 || w <= 0 || h <= 0) return null;
  let bmr = 10 * w + 6.25 * h - 5 * a;
  bmr += gender === "male" ? 5 : -161;
  return Math.round(bmr * activityFactor);
}

export default function App() {
  const [entries, setEntries] = useState([]);
  const [goal, setGoal] = useState(2000);
  const [goalInput, setGoalInput] = useState("2000");
  const [foodName, setFoodName] = useState("");
  const [foodCal, setFoodCal] = useState("");
  const [calAutoFilled, setCalAutoFilled] = useState(false);
  const [meal, setMeal] = useState("Breakfast");
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Goal calculator state
  const [showCalc, setShowCalc] = useState(false);
  const [calcAge, setCalcAge] = useState("");
  const [calcWeight, setCalcWeight] = useState("");
  const [calcHeight, setCalcHeight] = useState("");
  const [calcGender, setCalcGender] = useState("female");
  const [calcActivity, setCalcActivity] = useState("sedentary");
  const [calcResult, setCalcResult] = useState(null);
  const [calcError, setCalcError] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const rawEntries = await AsyncStorage.getItem(STORAGE_KEY);
        const rawGoal = await AsyncStorage.getItem(GOAL_KEY);
        if (rawEntries) setEntries(JSON.parse(rawEntries));
        if (rawGoal) {
          setGoal(parseInt(rawGoal, 10));
          setGoalInput(rawGoal);
        }
      } catch (e) {
        // ignore, start fresh
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }, [entries, loaded]);

  const saveGoal = useCallback(async (val) => {
    let v = parseInt(val, 10);
    if (isNaN(v) || v < 0) v = 0;
    setGoal(v);
    setGoalInput(String(v));
    await AsyncStorage.setItem(GOAL_KEY, String(v));
  }, []);

  const todaysEntries = entries.filter((e) => e.date === todayStr());
  const total = todaysEntries.reduce((sum, e) => sum + e.calories, 0);
  const remaining = goal - total;
  const pct = goal > 0 ? Math.min(100, Math.round((total / goal) * 100)) : 0;
  const isOver = total > goal;
  const suggestion = getDietSuggestion(total, goal);

  function handleNameChange(text) {
    setFoodName(text);
    setError(false);
    const est = lookupCalories(text);
    if (est != null) {
      setFoodCal(String(est));
      setCalAutoFilled(true);
    } else if (calAutoFilled) {
      setFoodCal("");
      setCalAutoFilled(false);
    }
  }

  function handleCalChange(text) {
    setFoodCal(text);
    setCalAutoFilled(false);
    setError(false);
  }

  function handleAdd() {
    const name = foodName.trim();
    const cal = parseInt(foodCal, 10);
    if (!name || isNaN(cal) || cal < 0) {
      setError(true);
      return;
    }
    setError(false);
    setEntries((prev) => [
      ...prev,
      { id: Date.now(), name, calories: cal, meal, date: todayStr() },
    ]);
    setFoodName("");
    setFoodCal("");
    setCalAutoFilled(false);
  }

  function handleDelete(id) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function handleCalculate() {
    const activityFactor = ACTIVITY_LEVELS.find(
      (a) => a.key === calcActivity,
    ).factor;
    const result = calculateRecommendedGoal({
      age: calcAge,
      weightKg: calcWeight,
      heightCm: calcHeight,
      gender: calcGender,
      activityFactor,
    });
    if (result == null) {
      setCalcError(true);
      setCalcResult(null);
      return;
    }
    setCalcError(false);
    setCalcResult(result);
  }

  function handleUseRecommended() {
    if (calcResult == null) return;
    saveGoal(String(calcResult));
    setShowCalc(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.app}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.h1}>Calorie counter</Text>
          <Text style={styles.date}>
            {new Date().toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </Text>
        </View>

        <View style={styles.goalRow}>
          <Text style={styles.goalLabel}>Daily goal</Text>
          <TextInput
            style={styles.goalInput}
            value={goalInput}
            keyboardType="numeric"
            onChangeText={setGoalInput}
            onEndEditing={() => saveGoal(goalInput)}
          />
          <Text style={styles.goalLabel}>kcal</Text>
        </View>

        <TouchableOpacity onPress={() => setShowCalc((v) => !v)}>
          <Text style={styles.calcToggle}>
            {showCalc
              ? "Hide calculator"
              : "Calculate a recommended goal for me"}
          </Text>
        </TouchableOpacity>

        {showCalc && (
          <View style={styles.calcCard}>
            <View style={styles.calcRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Age"
                placeholderTextColor={COLORS.muted}
                keyboardType="numeric"
                value={calcAge}
                onChangeText={setCalcAge}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Weight (kg)"
                placeholderTextColor={COLORS.muted}
                keyboardType="numeric"
                value={calcWeight}
                onChangeText={setCalcWeight}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Height (cm)"
                placeholderTextColor={COLORS.muted}
                keyboardType="numeric"
                value={calcHeight}
                onChangeText={setCalcHeight}
              />
            </View>

            <View style={styles.mealRow}>
              {["female", "male"].map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[
                    styles.mealChip,
                    calcGender === g && styles.mealChipActive,
                  ]}
                  onPress={() => setCalcGender(g)}
                >
                  <Text
                    style={[
                      styles.mealChipText,
                      calcGender === g && styles.mealChipTextActive,
                    ]}
                  >
                    {g === "female" ? "Female" : "Male"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.calcSubLabel}>Activity level</Text>
            <View style={styles.mealRow}>
              {ACTIVITY_LEVELS.map((a) => (
                <TouchableOpacity
                  key={a.key}
                  style={[
                    styles.mealChip,
                    calcActivity === a.key && styles.mealChipActive,
                  ]}
                  onPress={() => setCalcActivity(a.key)}
                >
                  <Text
                    style={[
                      styles.mealChipText,
                      calcActivity === a.key && styles.mealChipTextActive,
                    ]}
                  >
                    {a.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {calcError && (
              <Text style={styles.error}>
                Enter a valid age, weight, and height.
              </Text>
            )}

            <TouchableOpacity style={styles.addBtn} onPress={handleCalculate}>
              <Text style={styles.addBtnText}>Calculate</Text>
            </TouchableOpacity>

            {calcResult != null && (
              <View style={styles.calcResultBox}>
                <Text style={styles.calcResultText}>
                  Recommended:{" "}
                  <Text style={{ fontWeight: "700" }}>
                    {calcResult} kcal/day
                  </Text>
                </Text>
                <TouchableOpacity onPress={handleUseRecommended}>
                  <Text style={styles.calcUseLink}>Use this as my goal</Text>
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.suggestionDisclaimer}>
              Estimate only, based on general formulas -- not medical advice.
              Consult a professional for personalized guidance.
            </Text>
          </View>
        )}

        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <Text style={styles.summaryTotal}>
              {total} <Text style={styles.summaryTotalUnit}>kcal eaten</Text>
            </Text>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.remainingLabel}>
                {isOver ? "Over goal" : "Remaining"}
              </Text>
              <Text style={styles.remainingVal}>{Math.abs(remaining)}</Text>
            </View>
          </View>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${pct}%`,
                  backgroundColor: isOver ? COLORS.warn : COLORS.accent,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.suggestionCard}>
          <Text style={styles.suggestionLabel}>{suggestion.label}</Text>
          <Text style={styles.suggestionText}>{suggestion.text}</Text>
          <Text style={styles.suggestionDisclaimer}>
            General guidance only, not medical or professional dietary advice.
          </Text>
        </View>

        <View style={styles.addForm}>
          <View style={styles.addFormRow}>
            <TextInput
              style={[styles.input, { flex: 2 }]}
              placeholder="Food name, e.g. Banana"
              placeholderTextColor={COLORS.muted}
              value={foodName}
              onChangeText={handleNameChange}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="kcal"
              placeholderTextColor={COLORS.muted}
              keyboardType="numeric"
              value={foodCal}
              onChangeText={handleCalChange}
            />
          </View>

          {calAutoFilled && (
            <Text style={styles.autoNote}>
              Estimated automatically -- edit if needed
            </Text>
          )}

          <View style={styles.mealRow}>
            {MEALS.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.mealChip, meal === m && styles.mealChipActive]}
                onPress={() => setMeal(m)}
              >
                <Text
                  style={[
                    styles.mealChipText,
                    meal === m && styles.mealChipTextActive,
                  ]}
                >
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {error && (
            <Text style={styles.error}>
              Enter a food name and calorie amount.
            </Text>
          )}

          <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
            <Text style={styles.addBtnText}>Add entry</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>Today's log</Text>

        {todaysEntries.length === 0 ? (
          <Text style={styles.empty}>
            No entries yet today. Add your first meal above.
          </Text>
        ) : (
          MEALS.map((m) => {
            const group = todaysEntries.filter((e) => e.meal === m);
            if (group.length === 0) return null;
            return (
              <View key={m} style={styles.mealGroup}>
                <Text style={styles.sectionLabel}>{m}</Text>
                {group.map((e) => (
                  <View key={e.id} style={styles.entry}>
                    <Text style={styles.entryName}>{e.name}</Text>
                    <View style={styles.entryRight}>
                      <Text style={styles.entryCal}>{e.calories} kcal</Text>
                      <TouchableOpacity onPress={() => handleDelete(e.id)}>
                        <Text style={styles.delBtn}>×</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  app: {
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 24 : 8,
    paddingBottom: 60,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 20,
  },
  h1: {
    fontSize: 20,
    fontWeight: "600",
    color: COLORS.ink,
    letterSpacing: -0.2,
  },
  date: { fontSize: 13, color: COLORS.muted },
  goalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  goalLabel: { fontSize: 13, color: COLORS.muted },
  goalInput: {
    width: 70,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    fontSize: 13,
    backgroundColor: COLORS.card,
    color: COLORS.ink,
  },
  calcToggle: {
    fontSize: 12,
    color: COLORS.accent,
    fontWeight: "600",
    marginBottom: 14,
  },
  calcCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 20,
  },
  calcRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  calcSubLabel: {
    fontSize: 12,
    color: COLORS.muted,
    marginBottom: 8,
  },
  calcResultBox: {
    backgroundColor: COLORS.accentLight,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    alignItems: "flex-start",
  },
  calcResultText: {
    fontSize: 14,
    color: COLORS.ink,
    marginBottom: 6,
  },
  calcUseLink: {
    fontSize: 13,
    color: COLORS.accent,
    fontWeight: "700",
  },
  summaryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 20,
    marginBottom: 14,
  },
  summaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 12,
  },
  summaryTotal: { fontSize: 34, fontWeight: "600", color: COLORS.ink },
  summaryTotalUnit: { fontSize: 15, fontWeight: "400", color: COLORS.muted },
  remainingLabel: { fontSize: 13, color: COLORS.muted },
  remainingVal: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  barTrack: {
    height: 8,
    backgroundColor: COLORS.accentLight,
    borderRadius: 99,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 99 },
  suggestionCard: {
    backgroundColor: COLORS.accentLight,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
  },
  suggestionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.accent,
    marginBottom: 4,
  },
  suggestionText: {
    fontSize: 13,
    color: COLORS.ink,
    lineHeight: 19,
    marginBottom: 6,
  },
  suggestionDisclaimer: {
    fontSize: 11,
    color: COLORS.muted,
    fontStyle: "italic",
  },
  addForm: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 20,
  },
  addFormRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  input: {
    fontSize: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 9,
    backgroundColor: COLORS.bg,
    color: COLORS.ink,
  },
  autoNote: {
    fontSize: 11,
    color: COLORS.accent,
    marginTop: -4,
    marginBottom: 10,
    marginLeft: 2,
  },
  mealRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  mealChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.bg,
  },
  mealChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  mealChipText: { fontSize: 13, color: COLORS.muted, fontWeight: "500" },
  mealChipTextActive: { color: "#fff" },
  error: { color: COLORS.warn, fontSize: 12, marginBottom: 10, marginLeft: 2 },
  addBtn: {
    paddingVertical: 11,
    borderRadius: 9,
    backgroundColor: COLORS.accent,
    alignItems: "center",
  },
  addBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 10,
    marginLeft: 4,
  },
  mealGroup: { marginBottom: 18 },
  entry: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 11,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  entryName: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  entryRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  entryCal: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  delBtn: { fontSize: 20, color: COLORS.muted, paddingHorizontal: 4 },
  empty: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 13,
    paddingVertical: 30,
  },
});
