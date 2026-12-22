import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
  inject,
  signal,
  WritableSignal,
} from '@angular/core';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, catchError, of, forkJoin } from 'rxjs';

import { CommonModule } from '@angular/common';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';

import { DialogRaceResultsComponent } from '../../components/dialog-race-results/dialog-race-results.component';
import { F1ApiService } from '../../services/f1-api.service';
import { OverlayStateService } from '../../layout/overlay-state.service';
import { ConstructorStanding, DriverStanding } from '../../models/f1-api.models';
import { latestSeason } from '../../utils/season';
import teamsJson from '../../../assets/json/teams.json';

/** Ranking item (pilotos / equipos) */
interface DisplayItem {
  position: string;
  points: string;
  wins?: string;
  driverName?: string;
  teamName: string;
  imageUrl?: string;
  logoUrl?: string;
}

/** Entrada de podio para carreras */
interface PodiumEntry {
  position: string;
  driver: string;
}

/** Elemento a mostrar en la vista de carreras */
interface DisplayRace {
  round: string;
  race: string;
  date: string;
  podium: PodiumEntry[];
  circuitImage?: string;
}

interface TeamResponse {
  id: number;
  name: string;
  logo: string;
  pole_positions: number | null;
  fastest_laps: number | null;
}

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [CommonModule, RouterModule, MatSlideToggleModule, MatTableModule],
  templateUrl: './ranking.component.html',
  styleUrls: ['./ranking.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankingComponent implements OnInit {
  private f1Api = inject(F1ApiService);
  private route = inject(ActivatedRoute);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private overlayState = inject(OverlayStateService);

  private teamsData = teamsJson.response as TeamResponse[];

  /** Temporada que se muestra: siempre la última con resultados. */
  public readonly season = latestSeason();

  public items: WritableSignal<DisplayItem[]> = signal([]);
  public carreras: WritableSignal<DisplayRace[]> = signal([]);
  public isDrivers: WritableSignal<boolean> = signal(true);

  ngOnInit() {
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      switch (params['view']) {
        case 'teams':
          this.loadTeams();
          break;
        case 'races':
          this.loadRaces();
          break;
        default:
          this.loadDrivers();
      }
    });
  }

  /** Carga ranking de pilotos */
  loadDrivers() {
    this.isDrivers.set(true);
    this.carreras.set([]);
    this.f1Api
      .getDriverStandings(this.season)
      .pipe(map((list) => list.map((ds) => this.mapDriver(ds))))
      .subscribe((data) => this.items.set(data));
  }

  /** Carga ranking de equipos */
  loadTeams() {
    this.isDrivers.set(false);
    this.carreras.set([]);
    this.f1Api
      .getConstructorStandings(this.season)
      .pipe(map((list) => list.map((cs) => this.mapConstructor(cs))))
      .subscribe((data) => this.items.set(data));
  }

  /** Carga todas las carreras (calendario) y sus resultados opcionales */
  loadRaces() {
    this.isDrivers.set(false);
    this.items.set([]);

    forkJoin([this.f1Api.getSeasonResults(this.season), this.f1Api.getCircuits()])
      .pipe(
        map(([races, circuits]) =>
          races.map((race) => {
            const info = circuits.find((c) => c.circuitId === race.Circuit.circuitId);
            return {
              round: race.round,
              race: race.raceName ?? '—',
              date: race.date ?? '—',
              podium: (race.Results ?? []).slice(0, 3).map((rs) => ({
                position: rs.position,
                driver: `${rs.Driver.givenName} ${rs.Driver.familyName}`,
              })),
              circuitImage: info?.image,
            } as DisplayRace;
          })
        ),
        catchError(() => of([]))
      )
      .subscribe((data) => this.carreras.set(data));
  }

  openDialog(round: string, race: string) {
    this.overlayState.setOpen(true);

    this.f1Api.getRaceResults(this.season, round).subscribe((results) => {
      const raceData = [
        {
          raceName: race,
          results: results.map((r) => ({
            position: r.position ?? '—',
            driver: `${r.Driver.givenName ?? '—'} ${r.Driver.familyName ?? '—'}`,
            constructor: r.Constructor.name ?? '—',
            fastestLapTime: r.FastestLap?.Time?.time ?? '—',
            points: r.points ?? '—',
            grid: r.grid ?? '—',
          })),
        },
      ];

      const dialogRef = this.dialog.open(DialogRaceResultsComponent, {
        data: { season: this.season, round, race, raceData },
      });

      dialogRef.afterClosed().subscribe(() => {
        this.overlayState.setOpen(false);
      });
    });
  }

  /** Los pilotos sin foto publicada muestran sus iniciales. */
  onDriverImageError(driver: DisplayItem) {
    this.items.update((list) =>
      list.map((it) => (it === driver ? { ...it, imageUrl: undefined } : it))
    );
  }

  initials(name = ''): string {
    return name
      .split(' ')
      .map((word) => word[0] ?? '')
      .join('')
      .slice(0, 3);
  }

  private mapDriver(ds: DriverStanding): DisplayItem {
    const family = ds.Driver.familyName;
    let imageUrl = `https://media.formula1.com/image/upload/f_auto,c_limit,q_auto,w_1320/content/dam/fom-website/drivers/2025Drivers/${family}.jpg`;

    // Si el piloto es Franco Colapinto, usa la URL específica
    if (family === 'Colapinto' && ds.Driver.givenName === 'Franco') {
      imageUrl =
        'https://media.formula1.com/image/upload/f_auto,c_limit,q_auto,w_1320/fom-website/drivers/2025Drivers/colapinto.jpg';
    }

    return {
      position: ds.position,
      points: ds.points,
      wins: ds.wins,
      driverName: `${ds.Driver.givenName} ${family}`,
      teamName: ds.Constructors[0]?.name ?? '—',
      imageUrl: imageUrl,
    };
  }

  private mapConstructor(cs: ConstructorStanding): DisplayItem {
    const name = cs.Constructor.name;
    const match = this.teamsData.find((t) => t.name === name || t.name.includes(name));
    return {
      position: cs.position,
      points: cs.points,
      wins: cs.wins,
      teamName: name,
      logoUrl: match?.logo,
    };
  }
}
